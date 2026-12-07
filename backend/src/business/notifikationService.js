// LOGIKLAG / business: notifikationer til butikken (T066, US7, FR-012, FR-017)
const notifikationRepository = require('../persistence/notifikationRepository');
const { IkkeFundetFejl } = require('./fejl');

async function hent(bruger, kunUlaeste = false) {
  const notifikationer = await notifikationRepository.hentForButik(bruger.butikId, kunUlaeste);
  return notifikationer.map((n) => ({
    id: n.id,
    type: n.type,
    kundeseddelId: n.kundeseddelId,
    varelinjeId: n.varelinjeId ?? null,
    tekst: n.tekst,
    laest: n.laest,
    oprettet: n.oprettet,
  }));
}

// Kun egne notifikationer kan markeres som læst
async function markerLaest(bruger, id) {
  const opdateret = await notifikationRepository.markerLaest(id, bruger.butikId);
  if (opdateret === 0) throw new IkkeFundetFejl('Notifikationen findes ikke');
}

module.exports = { hent, markerLaest };
