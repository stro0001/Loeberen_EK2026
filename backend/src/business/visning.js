// LOGIKLAG / business: bygger svarene i formatet fra openapi.yaml (Kundeseddel, Varelinje, Svar, SmsBesked).
// Valgfrie felter uden værdi udelades, så de passer til kontrakten. Bruges af flere stories.
const butikRepository = require('../persistence/butikRepository');

// Opslag fra butik-id til { id, kode, navn }
async function hentButikOpslag() {
  const butikker = await butikRepository.hentAlle();
  return new Map(butikker.map(({ id, kode, navn }) => [id, { id, kode, navn }]));
}

const AFGJORT = ['modtaget', 'ikke_tilgaengelig', 'udloebet'];
const VALGFRIE = ['bemaerkning', 'stoerrelse', 'koen', 'farve', 'note'];

function svarTilVisning(s, butikker) {
  return {
    butik: butikker.get(s.butikId),
    svar: s.svar,
    kommentar: s.kommentar ?? null,
    tidspunkt: s.tidspunkt,
  };
}

function varelinjeTilVisning(v, butikker, svar = []) {
  const visning = {
    id: v.id,
    kategori: v.kategori,
    varenummer: v.varenummer,
    varenavn: v.varenavn,
    antal: v.antal,
    status: v.status,
    afsenderButik: v.afsenderButikId ? butikker.get(v.afsenderButikId) : null,
    svar: svar.map((s) => svarTilVisning(s, butikker)),
  };
  for (const felt of VALGFRIE) if (v[felt] !== null && v[felt] !== undefined) visning[felt] = v[felt];
  return visning;
}

function smsTilVisning(sms) {
  return {
    id: sms.id,
    type: sms.type,
    tekst: sms.tekst,
    oprettet: sms.oprettet,
    sendt: sms.sendt ?? null,
    fejl: sms.fejl ?? null,
  };
}

// varelinjer: [{ ...varelinje, svar: [...] }]
function kundeseddelTilVisning(k, butikker, varelinjer = [], sms = []) {
  const alleAfgjort = varelinjer.length > 0 && varelinjer.every((v) => AFGJORT.includes(v.status));
  const nogenModtaget = varelinjer.some((v) => v.status === 'modtaget');
  // Der er endnu ikke forsøgt sendt en afhentnings-SMS (en fejlet sendes igen med "Prøv igen")
  const afhentningFindes = sms.some((s) => s.type === 'afhentning');
  return {
    id: k.id,
    oprettendeButik: butikker.get(k.oprettendeButikId),
    initialer: k.initialer,
    kundeNavn: k.kundeNavn ?? null,
    kundeTelefon: k.kundeTelefon ?? null,
    oprettet: k.oprettet,
    frist: k.frist,
    afhentet: k.afhentet ?? null,
    afsluttet: k.afsluttet ?? null,
    klarTilSms: alleAfgjort && nogenModtaget && !afhentningFindes,
    varelinjer: varelinjer.map((v) => varelinjeTilVisning(v, butikker, v.svar)),
    sms: sms.map(smsTilVisning),
  };
}

module.exports = { hentButikOpslag, varelinjeTilVisning, kundeseddelTilVisning, smsTilVisning, AFGJORT };
