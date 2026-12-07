// PRÆSENTATIONSLAG: butikssiden. Frontend taler kun med backend via /api (constitution 3.1).
// T041 (US1) login/log ud · T047 (US2) ny kundeseddel · T051 (US3) kategorifelter · T060 (US4) flere varer
// T057 (US5) indgående forespørgsler · T064 (US6) afgjorte forsvinder · T071 (US7) mine kundesedler og
// notifikationer · T075 (US8) markér modtaget · T081 (US9) SMS-dialog · T085 (US10) alle SMS'er + prøv igen
import { api, ApiFejl } from './api.js';
import { visFelter } from './kategoriFelter.js';

const OPDATERING_MS = 20000; // research R11: synligt inden for 1 minut (SC-003, SC-004)

const STATUS_TEKST = {
  aaben: 'Åben',
  afventer_modtagelse: 'Afventer modtagelse',
  modtaget: 'Modtaget',
  ikke_tilgaengelig: 'Ikke tilgængelig',
  udloebet: 'Udløbet',
};
const KATEGORI_TEKST = { loebesko: 'Løbesko', loebetoej: 'Løbetøj', tilbehoer: 'Tilbehør' };
const KOEN_TEKST = { herre: 'Herre', dame: 'Dame', unisex: 'Unisex' };
const SMS_TYPE_TEKST = {
  afhentning: 'Afhentning',
  ikke_tilgaengelig: 'Varer der ikke kunne skaffes',
  afslag: 'Ingen varer kunne skaffes',
};

let session = null;

// ---------- Hjælpere ----------

// Bygger et element. Tekst sættes altid med textContent, så data aldrig tolkes som HTML.
function el(tag, egenskaber = {}, ...boern) {
  const e = document.createElement(tag);
  for (const [noegle, vaerdi] of Object.entries(egenskaber)) {
    if (vaerdi === undefined || vaerdi === null || vaerdi === false) continue;
    if (noegle === 'tekst') e.textContent = vaerdi;
    else if (noegle === 'klasse') e.className = vaerdi;
    else if (noegle.startsWith('on')) e.addEventListener(noegle.slice(2), vaerdi);
    else e.setAttribute(noegle, vaerdi === true ? '' : vaerdi);
  }
  for (const barn of boern.flat()) if (barn !== null && barn !== undefined) e.append(barn);
  return e;
}

const tidspunkt = (iso) => (iso ? new Date(iso).toLocaleString('da-DK', { dateStyle: 'short', timeStyle: 'short' }) : '');

function statusMaerke(status) {
  return el('span', { klasse: `status status-${status}`, tekst: STATUS_TEKST[status] || status });
}

function beskrivVare(v) {
  const detaljer = [
    KATEGORI_TEKST[v.kategori],
    v.stoerrelse,
    KOEN_TEKST[v.koen],
    v.farve,
    v.note,
  ].filter(Boolean);
  return `${v.antal > 1 ? `${v.antal} x ` : ''}${v.varenavn} (varenr. ${v.varenummer}) · ${detaljer.join(', ')}`;
}

function visFejlboks(boks, besked) {
  boks.textContent = besked;
  boks.hidden = !besked;
}

// ---------- US1: session og log ud ----------

async function start() {
  try {
    session = await api('/auth/mig'); // 401 sender automatisk til login.html
  } catch {
    return;
  }
  if (session.rolle !== 'butik') {
    location.href = 'login.html'; // kun butikker (FR-003)
    return;
  }
  document.getElementById('butikNavn').textContent = `– ${session.butik.navn}`;
  document.getElementById('brugerNavn').textContent = session.navn;

  tilfoejVare();
  await opdaterAlt();
  setInterval(opdaterAlt, OPDATERING_MS);
}

document.getElementById('logUd').addEventListener('click', async () => {
  try {
    await api('/auth/logout', { metode: 'POST' });
  } finally {
    location.href = 'login.html';
  }
});

async function opdaterAlt() {
  await Promise.all([hentMineKundesedler(), hentIndgaaende(), hentNotifikationer()]);
}

// ---------- US2, US3, US4: ny kundeseddel ----------

const kundeseddelForm = document.getElementById('kundeseddelForm');
const kundeseddelFejl = document.getElementById('kundeseddelFejl');
const kundeseddelKvittering = document.getElementById('kundeseddelKvittering');
const vareContainer = document.getElementById('varer');
const vareSkabelon = document.getElementById('vareSkabelon');
const gemKnap = document.getElementById('gemKundeseddel');

// Giver hver vare sit nummer og sine feltnavne (varelinjer[i].felt), så fejl fra backend kan markeres
function nummererVarer() {
  const varer = [...vareContainer.querySelectorAll('fieldset.vare')];
  varer.forEach((fieldset, i) => {
    fieldset.querySelector('.vareNr').textContent = i + 1;
    fieldset.querySelectorAll('.felt[data-navn]').forEach((f) => {
      f.dataset.felt = `varelinjer[${i}].${f.dataset.navn}`;
    });
    fieldset.querySelectorAll('.kategoriFelter .felt').forEach((f) => {
      f.dataset.felt = f.dataset.felt.replace(/^varelinjer\[\d+\]/, `varelinjer[${i}]`);
    });
    fieldset.dataset.index = i;
  });
  // US4: der kan ikke gemmes uden varer
  gemKnap.disabled = varer.length === 0;
}

function tilfoejVare() {
  const fieldset = vareSkabelon.content.firstElementChild.cloneNode(true);
  const kategori = fieldset.querySelector('select[name="kategori"]');
  // US3: kategorien vælges først, og felterne skifter med den (felterne nulstilles ved skift)
  kategori.addEventListener('change', () => {
    visFelter(kategori.value, fieldset.querySelector('.kategoriFelter'), Number(fieldset.dataset.index));
  });
  fieldset.querySelector('.fjernVare').addEventListener('click', () => {
    fieldset.remove();
    nummererVarer();
  });
  vareContainer.append(fieldset);
  nummererVarer();
}

document.getElementById('tilfoejVare').addEventListener('click', tilfoejVare);

function nulstilFormularFejl(form, fejlboks) {
  fejlboks.hidden = true;
  fejlboks.replaceChildren();
  form.querySelectorAll('.felt').forEach((felt) => {
    felt.classList.remove('fejl');
    felt.querySelector(':scope > .feltfejl')?.remove();
  });
}

// Viser hovedbeskeden og markerer hvert felt, backend siger mangler
function visFormularFejl(form, fejlboks, besked, felter = []) {
  fejlboks.replaceChildren(document.createTextNode(besked));
  const umarkerede = [];
  for (const { felt, besked: feltBesked } of felter) {
    const element = form.querySelector(`[data-felt="${CSS.escape(felt)}"]`);
    if (!element) {
      umarkerede.push(feltBesked);
      continue;
    }
    if (element.classList.contains('fejl')) continue; // én besked pr. felt
    element.classList.add('fejl');
    element.append(el('div', { klasse: 'feltfejl', tekst: feltBesked }));
  }
  if (umarkerede.length) fejlboks.append(el('ul', {}, umarkerede.map((b) => el('li', { tekst: b }))));
  fejlboks.hidden = false;
  fejlboks.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Læser én vare. Tomme valgfrie felter sendes ikke.
function laesVare(fieldset) {
  const vare = {};
  fieldset.querySelectorAll('input[name], select[name], textarea[name]').forEach((felt) => {
    const vaerdi = felt.value.trim();
    if (vaerdi === '') return;
    vare[felt.name] = felt.name === 'antal' ? Number(vaerdi) : vaerdi;
  });
  return vare;
}

function laesKundeseddel() {
  return {
    initialer: kundeseddelForm.initialer.value.trim(),
    kundeNavn: kundeseddelForm.kundeNavn.value.trim(),
    kundeTelefon: kundeseddelForm.kundeTelefon.value.replace(/\s/g, ''),
    varelinjer: [...vareContainer.querySelectorAll('fieldset.vare')].map(laesVare),
  };
}

kundeseddelForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  nulstilFormularFejl(kundeseddelForm, kundeseddelFejl);
  kundeseddelKvittering.hidden = true;

  gemKnap.disabled = true;
  try {
    const kundeseddel = await api('/kundesedler', { metode: 'POST', data: laesKundeseddel() });
    const antal = kundeseddel.varelinjer.length;
    kundeseddelKvittering.textContent =
      `Kundesedlen er gemt (${kundeseddel.oprettendeButik.navn}, ${kundeseddel.initialer}, ` +
      `${tidspunkt(kundeseddel.oprettet)}). Forespørgslen på ${antal === 1 ? '1 vare' : `${antal} varer`} ` +
      'er sendt til de andre butikker.';
    kundeseddelKvittering.hidden = false;

    const initialer = kundeseddelForm.initialer.value; // medarbejderen er den samme
    kundeseddelForm.reset();
    kundeseddelForm.initialer.value = initialer;
    vareContainer.replaceChildren();
    tilfoejVare();
    hentMineKundesedler();
  } catch (fejl) {
    visFormularFejl(kundeseddelForm, kundeseddelFejl, fejl.message, fejl instanceof ApiFejl ? fejl.felter : []);
  } finally {
    nummererVarer();
  }
});

// ---------- US7, US8, US9, US10: mine kundesedler ----------

const mineListe = document.getElementById('mineListe');
const mineFejl = document.getElementById('mineFejl');
const tilbudtSms = new Set(); // kundesedler, hvor SMS-dialogen allerede er vist

function statusTekst(v) {
  if (v.status === 'afventer_modtagelse' && v.afsenderButik) {
    return `Afventer modtagelse fra ${v.afsenderButik.navn}`;
  }
  return STATUS_TEKST[v.status];
}

function vareRaekkeEgen(v) {
  const jaSvar = v.svar.find((s) => s.svar === 'ja');
  const info = el('div', {},
    el('div', { tekst: beskrivVare(v) }),
    jaSvar?.kommentar ? el('div', { klasse: 'diskret', tekst: `Kommentar fra ${jaSvar.butik.navn}: ${jaSvar.kommentar}` }) : null,
    v.svar.length
      ? el('div', {
          klasse: 'diskret',
          tekst: `Svar: ${v.svar.map((s) => `${s.butik.navn} ${s.svar} (${tidspunkt(s.tidspunkt)})`).join(', ')}`,
        })
      : null
  );
  const handlinger = el('div', { klasse: 'handlinger' },
    el('span', { klasse: `status status-${v.status}`, tekst: statusTekst(v) }),
    // US8: kun varer, der afventer modtagelse, kan markeres som modtaget
    v.status === 'afventer_modtagelse'
      ? el('button', { type: 'button', tekst: 'Markér modtaget', onclick: () => markerModtaget(v.id) })
      : null
  );
  return el('div', { klasse: 'vare-raekke' }, info, handlinger);
}

function smsListe(kundeseddel) {
  if (!kundeseddel.sms.length) return null;
  return el('ul', { klasse: 'sms-liste' },
    kundeseddel.sms.map((s) =>
      el('li', {},
        el('strong', { tekst: `SMS – ${SMS_TYPE_TEKST[s.type]}: ` }),
        s.sendt
          ? el('span', { tekst: `sendt ${tidspunkt(s.sendt)}` })
          : el('span', { klasse: 'sms-fejl', tekst: `ikke sendt (${s.fejl || 'ukendt fejl'}) ` }),
        !s.sendt ? el('button', { type: 'button', klasse: 'sekundaer', tekst: 'Prøv igen', onclick: () => gensendSms(s.id) }) : null,
        el('div', { klasse: 'diskret', tekst: s.tekst })
      )
    )
  );
}

function kundeseddelKort(k) {
  return el('article', { klasse: 'kundeseddel', id: `ks-${k.id}` },
    el('h3', { tekst: `${k.kundeNavn || 'Anonymiseret kunde'}${k.kundeTelefon ? ` · ${k.kundeTelefon}` : ''}` }),
    el('div', {
      klasse: 'diskret',
      tekst: `Oprettet ${tidspunkt(k.oprettet)} af ${k.initialer} · frist ${tidspunkt(k.frist)}` +
        (k.afsluttet ? ` · afsluttet ${tidspunkt(k.afsluttet)}` : ''),
    }),
    k.varelinjer.map(vareRaekkeEgen),
    k.klarTilSms
      ? el('div', { klasse: 'handlinger' },
          el('button', { type: 'button', tekst: 'Send SMS til kunden', onclick: () => aabnSmsDialog(k) }))
      : null,
    smsListe(k)
  );
}

let senesteKundesedler = [];

async function hentMineKundesedler() {
  try {
    senesteKundesedler = await api('/kundesedler');
    visFejlboks(mineFejl, '');
    mineListe.replaceChildren(
      ...(senesteKundesedler.length
        ? senesteKundesedler.map(kundeseddelKort)
        : [el('p', { klasse: 'diskret', tekst: 'Ingen kundesedler endnu.' })])
    );
    // US9: dialogen åbnes automatisk én gang, når en kundeseddel bliver klar
    const klar = senesteKundesedler.find((k) => k.klarTilSms && !tilbudtSms.has(k.id));
    if (klar && !smsDialog.open) aabnSmsDialog(klar);
  } catch (fejl) {
    visFejlboks(mineFejl, fejl.message);
  }
}

async function markerModtaget(varelinjeId) {
  try {
    await api(`/varelinjer/${varelinjeId}/modtaget`, { metode: 'POST' });
  } catch (fejl) {
    visFejlboks(mineFejl, fejl.message);
  }
  await hentMineKundesedler();
}

async function gensendSms(smsId) {
  try {
    await api(`/sms/${smsId}/gensend`, { metode: 'POST' });
    visFejlboks(mineFejl, '');
  } catch (fejl) {
    visFejlboks(mineFejl, fejl.message);
  }
  await hentMineKundesedler();
}

// ---------- US9: SMS-dialog (FR-021) ----------

const smsDialog = document.getElementById('smsDialog');
const smsValg = document.getElementById('smsValg');
const smsRedigering = document.getElementById('smsRedigering');
const smsTekst = document.getElementById('smsTekst');
const smsFejl = document.getElementById('smsFejl');
let smsKundeseddel = null;

function aabnSmsDialog(k) {
  smsKundeseddel = k;
  tilbudtSms.add(k.id);
  const modtagne = k.varelinjer.filter((v) => v.status === 'modtaget').length;
  document.getElementById('smsIntro').textContent =
    `Alle varer til ${k.kundeNavn} er afgjort, og ${modtagne} ${modtagne === 1 ? 'vare er' : 'varer er'} modtaget.`;
  smsValg.hidden = false;
  smsRedigering.hidden = true;
  visFejlboks(smsFejl, '');
  smsDialog.showModal();
}

async function sendSms(data) {
  visFejlboks(smsFejl, '');
  try {
    await api(`/kundesedler/${smsKundeseddel.id}/sms`, { metode: 'POST', data });
    smsDialog.close();
  } catch (fejl) {
    // Ved fejl gemmes SMS'en og kan sendes igen fra kundesedlen med "Prøv igen"
    visFejlboks(smsFejl, `SMS'en blev ikke sendt: ${fejl.message}`);
    if (fejl.status === 502 || fejl.status === 409) smsValg.hidden = smsRedigering.hidden = true;
  }
  await hentMineKundesedler();
}

document.getElementById('smsJa').addEventListener('click', () => sendSms({}));
document.getElementById('smsNej').addEventListener('click', async () => {
  try {
    const udkast = await api(`/kundesedler/${smsKundeseddel.id}/sms-udkast`);
    smsTekst.value = udkast.tekst;
    smsValg.hidden = true;
    smsRedigering.hidden = false;
    smsTekst.focus();
  } catch (fejl) {
    visFejlboks(smsFejl, fejl.message);
  }
});
document.getElementById('smsSend').addEventListener('click', () => {
  if (!smsTekst.value.trim()) return visFejlboks(smsFejl, 'Skriv en tekst til kunden');
  sendSms({ tekst: smsTekst.value.trim() });
});
document.getElementById('smsLuk').addEventListener('click', () => smsDialog.close());

// ---------- US5, US6: indgående forespørgsler ----------

const indgaaendeListe = document.getElementById('indgaaendeListe');
const indgaaendeFejl = document.getElementById('indgaaendeFejl');

function vareRaekkeIndgaaende(v) {
  const egetSvar = v.svar[0];
  if (egetSvar) {
    return el('div', { klasse: 'vare-raekke' },
      el('div', { tekst: beskrivVare(v) }),
      el('span', { klasse: 'diskret', tekst: `Du har svaret ${egetSvar.svar}` }));
  }
  const kommentar = el('input', { placeholder: 'Kommentar (valgfri)', maxlength: '500', 'aria-label': 'Kommentar' });
  const svar = (valg) => besvar(v.id, valg, kommentar.value);
  return el('div', { klasse: 'vare-raekke' },
    el('div', { tekst: beskrivVare(v) }, v.bemaerkning ? el('div', { klasse: 'diskret', tekst: v.bemaerkning }) : null),
    el('div', { klasse: 'handlinger' },
      kommentar,
      el('button', { type: 'button', tekst: 'Ja, vi sender', onclick: () => svar('ja') }),
      el('button', { type: 'button', klasse: 'sekundaer', tekst: 'Nej', onclick: () => svar('nej') })
    )
  );
}

function forespoergselKort(f) {
  return el('article', { klasse: 'kundeseddel', id: `fs-${f.kundeseddelId}` },
    el('h3', { tekst: `Fra ${f.oprettendeButik.navn}` }),
    el('div', { klasse: 'diskret', tekst: `Oprettet ${tidspunkt(f.oprettet)} af ${f.initialer} · frist ${tidspunkt(f.frist)}` }),
    f.varelinjer.map(vareRaekkeIndgaaende)
  );
}

async function hentIndgaaende() {
  try {
    // Kun åbne varer: en vare med ja forsvinder, og en forespørgsel uden åbne varer vises ikke (FR-014, FR-016)
    const forespoergsler = await api('/forespoergsler');
    indgaaendeListe.replaceChildren(
      ...(forespoergsler.length
        ? forespoergsler.map(forespoergselKort)
        : [el('p', { klasse: 'diskret', tekst: 'Ingen åbne forespørgsler lige nu.' })])
    );
  } catch (fejl) {
    visFejlboks(indgaaendeFejl, fejl.message);
  }
}

async function besvar(varelinjeId, svar, kommentar) {
  visFejlboks(indgaaendeFejl, '');
  try {
    await api(`/varelinjer/${varelinjeId}/svar`, {
      metode: 'POST',
      data: kommentar.trim() ? { svar, kommentar: kommentar.trim() } : { svar },
    });
  } catch (fejl) {
    // Fx 409: en anden butik nåede at svare ja først. Varen forsvinder ved genindlæsning.
    visFejlboks(indgaaendeFejl, fejl.message);
  }
  await hentIndgaaende();
}

// ---------- US7: notifikationer ----------

const notifikationKnap = document.getElementById('notifikationKnap');
const notifikationBadge = document.getElementById('notifikationBadge');
const notifikationListe = document.getElementById('notifikationListe');

async function hentNotifikationer() {
  try {
    const ulaeste = await api('/notifikationer?ulaest=true');
    notifikationBadge.textContent = ulaeste.length;
    notifikationBadge.hidden = ulaeste.length === 0;
    if (!notifikationListe.hidden) await visNotifikationsliste();
  } catch {
    // badge opdateres ved næste polling
  }
}

async function visNotifikationsliste() {
  const alle = (await api('/notifikationer')).slice(0, 30);
  notifikationListe.replaceChildren(
    ...(alle.length
      ? alle.map((n) =>
          el('button', {
            type: 'button',
            klasse: n.laest ? '' : 'ulaest',
            tekst: `${tidspunkt(n.oprettet)} – ${n.tekst}`,
            onclick: () => aabnNotifikation(n),
          }))
      : [el('div', { klasse: 'tom', tekst: 'Ingen notifikationer.' })])
  );
}

async function aabnNotifikation(n) {
  if (!n.laest) await api(`/notifikationer/${n.id}/laest`, { metode: 'POST' });
  notifikationListe.hidden = true;
  notifikationKnap.setAttribute('aria-expanded', 'false');
  await opdaterAlt();
  const maal = document.getElementById(n.type === 'ny_forespoergsel' ? `fs-${n.kundeseddelId}` : `ks-${n.kundeseddelId}`);
  if (maal) {
    maal.scrollIntoView({ behavior: 'smooth', block: 'center' });
    maal.classList.add('fremhaevet');
    setTimeout(() => maal.classList.remove('fremhaevet'), 2500);
  }
}

notifikationKnap.addEventListener('click', async () => {
  notifikationListe.hidden = !notifikationListe.hidden;
  notifikationKnap.setAttribute('aria-expanded', String(!notifikationListe.hidden));
  if (!notifikationListe.hidden) await visNotifikationsliste();
});

start();
