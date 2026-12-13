// LOGIKLAG / business: SMS til kunden
// T078 (US9): afhentnings-SMS (standard eller redigeret), gensend og afslutning af kundesedlen.
// T083 (US10): ikke-tilgængelig-SMS efter afhentning og automatisk afslags-SMS.
// Kundeafhentning: efter afhentnings-SMS'en venter kundesedlen på, at kunden henter varerne.
// Først når medarbejderen klikker "Afhentet", bliver kundesedlen afsluttet.
// FR-020 til FR-024, FR-029, FR-032, SC-009, edge case om SMS-fejl.
const kundeseddelRepository = require('../persistence/kundeseddelRepository');
const smsBeskedRepository = require('../persistence/smsBeskedRepository');
const butikRepository = require('../persistence/butikRepository');
const smsGateway = require('../persistence/smsGateway');
const smsTekster = require('./smsTekster');
const { smsTilVisning, AFGJORT } = require('./visning');
const { IkkeFundetFejl, IngenAdgangFejl, KonfliktFejl, SmsFejl } = require('./fejl');

const IKKE_SKAFFET = ['ikke_tilgaengelig', 'udloebet'];

const alleAfgjort = (varer) => varer.length > 0 && varer.every((v) => AFGJORT.includes(v.status));
const modtagne = (varer) => varer.filter((v) => v.status === 'modtaget');
const ikkeSkaffede = (varer) => varer.filter((v) => IKKE_SKAFFET.includes(v.status));
const findSms = (sms, type) => sms.find((s) => s.type === type);
const erSendt = (sms, type) => sms.some((s) => s.type === type && s.sendt);

// Alle varer afgjort, mindst én modtaget, og der er ikke forsøgt sendt en afhentnings-SMS endnu
function erKlarTilAfhentningsSms(varer, sms) {
  return alleAfgjort(varer) && modtagne(varer).length > 0 && !findSms(sms, 'afhentning');
}

async function hentMedSms(kundeseddelId) {
  const kundeseddel = await kundeseddelRepository.hentVedId(kundeseddelId);
  if (!kundeseddel) return null;
  kundeseddel.sms = await smsBeskedRepository.hentForKundeseddel(kundeseddelId);
  kundeseddel.butik = await butikRepository.hentVedId(kundeseddel.oprettendeButikId);
  return kundeseddel;
}

async function hentEgen(bruger, kundeseddelId) {
  const kundeseddel = await hentMedSms(kundeseddelId);
  if (!kundeseddel) throw new IkkeFundetFejl('Kundesedlen findes ikke');
  if (kundeseddel.oprettendeButikId !== bruger.butikId) {
    throw new IngenAdgangFejl('Du kan kun sende SMS for din egen butiks kundesedler');
  }
  return kundeseddel;
}

// Gemmer SMS'en og sender den. En fejl gemmes på beskeden og ændrer ikke varernes status.
async function gemOgSend(kundeseddel, type, tekst, nu) {
  if (!kundeseddel.kundeTelefon) {
    throw new KonfliktFejl('Kundens telefonnummer er slettet, så der kan ikke sendes SMS');
  }
  const id = await smsBeskedRepository.opret(null, {
    kundeseddelId: kundeseddel.id,
    type,
    modtager: kundeseddel.kundeTelefon,
    tekst,
    oprettet: nu,
  });
  const sendt = await forsoegAfsendelse(id, kundeseddel.kundeTelefon, tekst, nu);
  return { id, sendt };
}

async function forsoegAfsendelse(smsId, til, tekst, nu) {
  try {
    await smsGateway.send({ til, tekst });
    await smsBeskedRepository.markerSendt(smsId, nu);
    return true;
  } catch (fejl) {
    await smsBeskedRepository.markerFejl(smsId, fejl.message);
    return false;
  }
}

const tekstData = (kundeseddel, varer) => ({
  kundeNavn: kundeseddel.kundeNavn,
  butikNavn: kundeseddel.butik.navn,
  varer,
});

// FR-022: efter afhentnings-SMS'en sendes automatisk en SMS om de varer, der ikke kunne skaffes
async function sendIkkeTilgaengeligHvisNoedvendig(kundeseddel, nu) {
  const mangler = ikkeSkaffede(kundeseddel.varelinjer);
  if (mangler.length === 0 || findSms(kundeseddel.sms, 'ikke_tilgaengelig')) return null;
  const tekst = smsTekster.ikkeTilgaengelig(tekstData(kundeseddel, mangler));
  return gemOgSend(kundeseddel, 'ikke_tilgaengelig', tekst, nu);
}

// Kundesedlen er afsluttet, når alle varer er afgjort, de nødvendige SMS'er er sendt (data-model.md),
// og kunden har hentet varerne, hvis nogen blev modtaget
async function afslutHvisFaerdig(kundeseddelId, nu) {
  const k = await hentMedSms(kundeseddelId);
  if (!k || k.afsluttet || !alleAfgjort(k.varelinjer)) return false;

  const faerdig =
    modtagne(k.varelinjer).length > 0
      ? erSendt(k.sms, 'afhentning') &&
        Boolean(k.afhentet) &&
        (ikkeSkaffede(k.varelinjer).length === 0 || erSendt(k.sms, 'ikke_tilgaengelig'))
      : erSendt(k.sms, 'afslag');

  if (faerdig) await kundeseddelRepository.saetAfsluttet(kundeseddelId, nu);
  return faerdig;
}

// GET /kundesedler/{id}/sms-udkast (FR-021)
async function lavUdkast(bruger, kundeseddelId) {
  const k = await hentEgen(bruger, kundeseddelId);
  if (!erKlarTilAfhentningsSms(k.varelinjer, k.sms)) {
    throw new KonfliktFejl('Kundesedlen er ikke klar til SMS. Alle varer skal være afgjort, og mindst én modtaget');
  }
  return { til: k.kundeTelefon || '', tekst: smsTekster.afhentning(tekstData(k, modtagne(k.varelinjer))) };
}

// POST /kundesedler/{id}/sms: afhentnings-SMS med standardtekst eller medarbejderens tekst (FR-021)
async function sendAfhentning(bruger, kundeseddelId, { tekst } = {}, nu) {
  const k = await hentEgen(bruger, kundeseddelId);
  if (findSms(k.sms, 'afhentning')) {
    throw new KonfliktFejl('Der er allerede lavet en afhentnings-SMS. Brug "Prøv igen", hvis den fejlede');
  }
  if (!erKlarTilAfhentningsSms(k.varelinjer, k.sms)) {
    throw new KonfliktFejl('Kundesedlen er ikke klar til SMS. Alle varer skal være afgjort, og mindst én modtaget');
  }

  const besked = (typeof tekst === 'string' && tekst.trim()) || smsTekster.afhentning(tekstData(k, modtagne(k.varelinjer)));
  const afhentning = await gemOgSend(k, 'afhentning', besked, nu);
  if (!afhentning.sendt) throw new SmsFejl("SMS'en blev ikke sendt. Prøv igen.");

  k.sms = await smsBeskedRepository.hentForKundeseddel(k.id);
  await sendIkkeTilgaengeligHvisNoedvendig(k, nu);
  await afslutHvisFaerdig(k.id, nu);

  const alle = await smsBeskedRepository.hentForKundeseddel(k.id);
  return alle.filter((s) => s.type !== 'afslag').map(smsTilVisning);
}

// POST /sms/{id}/gensend (edge case om SMS-fejl)
async function gensend(bruger, smsId, nu) {
  const sms = await smsBeskedRepository.hentVedId(smsId);
  if (!sms) throw new IkkeFundetFejl("SMS'en findes ikke");
  const k = await hentEgen(bruger, sms.kundeseddelId);
  if (sms.sendt) throw new KonfliktFejl("SMS'en er allerede sendt");
  if (!k.kundeTelefon) throw new KonfliktFejl('Kundens telefonnummer er slettet, så der kan ikke sendes SMS');

  const sendt = await forsoegAfsendelse(sms.id, k.kundeTelefon, sms.tekst, nu);
  if (!sendt) throw new SmsFejl("SMS'en blev heller ikke sendt denne gang. Prøv igen senere.");

  if (sms.type === 'afhentning') {
    k.sms = await smsBeskedRepository.hentForKundeseddel(k.id);
    await sendIkkeTilgaengeligHvisNoedvendig(k, nu);
  }
  await afslutHvisFaerdig(k.id, nu);
  return smsTilVisning(await smsBeskedRepository.hentVedId(sms.id));
}

// POST /kundesedler/{id}/afhentet: kunden har hentet varerne. Kræver, at afhentnings-SMS'en er sendt.
async function markerAfhentet(bruger, kundeseddelId, nu) {
  const k = await hentEgen(bruger, kundeseddelId);
  if (k.afhentet) throw new KonfliktFejl('Kundesedlen er allerede markeret som afhentet');
  if (!erSendt(k.sms, 'afhentning')) {
    throw new KonfliktFejl('Kunden har ikke fået SMS om afhentning endnu. Send SMS\'en først');
  }
  await kundeseddelRepository.saetAfhentet(k.id, nu);
  await afslutHvisFaerdig(k.id, nu);
}

// US10 (FR-023): når alle varer er afgjort, og ingen er modtaget, får kunden automatisk én afslags-SMS.
// Kaldes efter "ikke tilgængelig" (svarService) og efter udløb (udloebService). Kaster ikke fejl.
async function vurderAutomatiskSms(kundeseddelId, nu) {
  const k = await hentMedSms(kundeseddelId);
  if (!k || !alleAfgjort(k.varelinjer) || modtagne(k.varelinjer).length > 0) return null;
  if (findSms(k.sms, 'afslag') || !k.kundeTelefon) return null;

  const resultat = await gemOgSend(k, 'afslag', smsTekster.afslag(tekstData(k, [])), nu);
  await afslutHvisFaerdig(k.id, nu);
  return resultat;
}

module.exports = {
  erKlarTilAfhentningsSms,
  lavUdkast,
  sendAfhentning,
  gensend,
  afslutHvisFaerdig,
  markerAfhentet,
  vurderAutomatiskSms,
};
