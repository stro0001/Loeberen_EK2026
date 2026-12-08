// LOGIKLAG / business: varekatalog (FR-011b). Ét varenummer = ét varenavn.
// Navnet huskes første gang, varenummeret bruges. Alle butikker må rette et forkert navn,
// og rettelsen gælder alle steder, også på gamle kundesedler og i nøgletallene.
const vareRepository = require('../persistence/vareRepository');
const { hentButikOpslag } = require('./visning');
const { ValideringsFejl, IkkeFundetFejl } = require('./fejl');

// Fjerner mellemrum før og efter og dobbelte mellemrum inde i navnet
const rydNavn = (navn) => (typeof navn === 'string' ? navn.trim().replace(/\s+/g, ' ') : '');

async function tilVisning(vare) {
  const butikker = await hentButikOpslag();
  const butik = (id) => (id ? butikker.get(id) ?? null : null);
  return {
    varenummer: vare.varenummer,
    varenavn: vare.varenavn,
    oprettetAf: butik(vare.oprettetAfButikId),
    rettetAf: butik(vare.rettetAfButikId),
    rettet: vare.rettet ?? null,
  };
}

async function hent(varenummer) {
  const vare = await vareRepository.hent(varenummer);
  if (!vare) throw new IkkeFundetFejl('Varenummeret er ikke brugt før');
  return tilVisning(vare);
}

async function retNavn(bruger, varenummer, data, nu) {
  const varenavn = rydNavn(data?.varenavn);
  if (!varenavn) throw new ValideringsFejl([{ felt: 'varenavn', besked: 'Varenavn skal udfyldes' }]);
  const antal = await vareRepository.retNavn({ varenummer, varenavn, butikId: bruger.butikId, tid: nu });
  if (!antal) throw new IkkeFundetFejl('Varenummeret er ikke brugt før');
  return hent(varenummer);
}

module.exports = { hent, retNavn, rydNavn };
