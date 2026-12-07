// LOGIKLAG / business: anonymisering af kundens persondata (T108, US16, FR-032, SC-010)
// 30 døgn efter, at kundesedlen er afsluttet, ryddes navn og telefon samt modtager og tekst i SMS'erne.
// Varelinjer, svar, statusser og tidspunkter bevares, så nøgletallene ikke ændres.
const { medTransaktion } = require('../persistence/db');
const kundeseddelRepository = require('../persistence/kundeseddelRepository');

const GRAENSE_DOEGN = 30;
const DAG_MS = 24 * 60 * 60 * 1000;

async function koer(nu) {
  const graense = new Date(nu.getTime() - GRAENSE_DOEGN * DAG_MS);
  const kundesedler = await kundeseddelRepository.hentTilAnonymisering(graense);
  for (const k of kundesedler) {
    await medTransaktion((conn) => kundeseddelRepository.anonymiser(conn, k.id, nu));
  }
  return { antalAnonymiseret: kundesedler.length };
}

module.exports = { koer };
