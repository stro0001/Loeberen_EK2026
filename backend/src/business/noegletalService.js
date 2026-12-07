// LOGIKLAG / business: ledelsens nøgletal (T095 US13, T100 US14, FR-026 til FR-028, SC-008)
// Uden butik: hele kæden. Med butik: kundesedler, butikken har oprettet, og varer, den har sendt.
// "Sender mest" og "modtager mest" viser altid alle 7 butikker, så den valgte butik kan sammenlignes.
const butikRepository = require('../persistence/butikRepository');
const noegletalRepository = require('../persistence/noegletalRepository');
const { ValideringsFejl } = require('./fejl');

const STATUSSER = ['aaben', 'afventer_modtagelse', 'modtaget', 'ikke_tilgaengelig', 'udloebet'];
const DAG_MS = 24 * 60 * 60 * 1000;
const DATO = /^\d{4}-\d{2}-\d{2}$/;

const tilDato = (tekst) => new Date(`${tekst}T00:00:00Z`);

async function hent({ fra, til, butikKode } = {}) {
  const felter = [];
  if (fra && (!DATO.test(fra) || Number.isNaN(tilDato(fra).getTime()))) {
    felter.push({ felt: 'fra', besked: 'Fra-datoen er ugyldig' });
  }
  if (til && (!DATO.test(til) || Number.isNaN(tilDato(til).getTime()))) {
    felter.push({ felt: 'til', besked: 'Til-datoen er ugyldig' });
  }
  if (!felter.length && fra && til && fra > til) {
    felter.push({ felt: 'til', besked: 'Til-datoen skal være samme dag som eller efter fra-datoen' });
  }

  let butik = null;
  if (butikKode) {
    const fundet = await butikRepository.hentVedKode(String(butikKode).toUpperCase());
    if (!fundet) felter.push({ felt: 'butik', besked: 'Ukendt butik' });
    else butik = { id: fundet.id, kode: fundet.kode, navn: fundet.navn };
  }
  if (felter.length) throw new ValideringsFejl(felter, 'Nøgletallene kan ikke vises. Ret perioden eller butikken.');

  // Til-datoen tæller med: alt før midnat efter til-datoen
  const filter = {
    fra: fra ? tilDato(fra) : null,
    tilFoer: til ? new Date(tilDato(til).getTime() + DAG_MS) : null,
    butikId: butik ? butik.id : null,
  };

  const [forespoergsler, forsendelser, sender, modtager, top10, status, timer] = await Promise.all([
    noegletalRepository.antalForespoergsler(filter),
    noegletalRepository.antalForsendelser(filter),
    noegletalRepository.senderMest(filter),
    noegletalRepository.modtagerMest(filter),
    noegletalRepository.mestEfterspurgte(filter),
    noegletalRepository.statusFordeling(filter),
    noegletalRepository.gnsTimerTilJa(filter),
  ]);

  const statusFordeling = Object.fromEntries(STATUSSER.map((s) => [s, 0]));
  for (const r of status) statusFordeling[r.status] = Number(r.antal);

  return {
    periode: { fra: fra || null, til: til || null },
    butik,
    antalForespoergsler: forespoergsler,
    antalForsendelser: forsendelser,
    senderMest: sender,
    modtagerMest: modtager,
    mestEfterspurgte: top10,
    statusFordeling,
    gnsTimerTilJa: timer === null ? null : Math.round(timer * 10) / 10,
  };
}

module.exports = { hent };
