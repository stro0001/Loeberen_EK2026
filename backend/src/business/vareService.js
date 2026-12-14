// LOGIKLAG / business: varekatalog (FR-011b). Ét stylenr = ét varenavn.
// Grundlaget er Løberens varesortiment, hvor navnene er låst. Et nyt stylenr huskes første gang, det bruges,
// og dets navn må alle butikker rette. Rettelsen gælder alle steder, også på gamle kundesedler og i nøgletallene.
const vareRepository = require('../persistence/vareRepository');
const { hentButikOpslag } = require('./visning');
const { rydStylenr } = require('./varelinjeValidering');
const { ValideringsFejl, IkkeFundetFejl, KonfliktFejl } = require('./fejl');

const MIN_SOEGNING = 2; // tegn, før der søges på varenavn

// Fjerner mellemrum før og efter og dobbelte mellemrum inde i navnet
const rydNavn = (navn) => (typeof navn === 'string' ? navn.trim().replace(/\s+/g, ' ') : '');

async function tilVisning(vare, butikker = null) {
  const opslag = butikker ?? (await hentButikOpslag());
  const butik = (id) => (id ? opslag.get(id) ?? null : null);
  return {
    stylenr: vare.stylenr,
    varenavn: vare.varenavn,
    fraSortiment: vare.fraSortiment,
    oprettetAf: butik(vare.oprettetAfButikId),
    rettetAf: butik(vare.rettetAfButikId),
    rettet: vare.rettet ?? null,
  };
}

async function hent(stylenr) {
  const vare = await vareRepository.hent(rydStylenr(stylenr));
  if (!vare) throw new IkkeFundetFejl('Stylenummeret er ikke brugt før');
  return tilVisning(vare);
}

// Forslag, mens medarbejderen skriver varenavnet (eller stylenummeret)
async function soeg(tekst) {
  const renset = rydNavn(tekst);
  if (renset.length < MIN_SOEGNING) return [];
  const varer = await vareRepository.soeg(renset);
  const butikker = await hentButikOpslag();
  return Promise.all(varer.map((vare) => tilVisning(vare, butikker)));
}

async function retNavn(bruger, stylenr, data, nu) {
  const nr = rydStylenr(stylenr);
  const varenavn = rydNavn(data?.varenavn);
  if (!varenavn) throw new ValideringsFejl([{ felt: 'varenavn', besked: 'Varenavn skal udfyldes' }]);
  const vare = await vareRepository.hent(nr);
  if (!vare) throw new IkkeFundetFejl('Stylenummeret er ikke brugt før');
  if (vare.fraSortiment) throw new KonfliktFejl('Navnet kommer fra Løberens varesortiment og kan ikke rettes');
  await vareRepository.retNavn({ stylenr: nr, varenavn, butikId: bruger.butikId, tid: nu });
  return hent(nr);
}

module.exports = { hent, soeg, retNavn, rydNavn };
