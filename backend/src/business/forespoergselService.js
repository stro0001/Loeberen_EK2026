// LOGIKLAG / business: indgående forespørgsler fra de andre butikker
// T054 (US5), T063 (US6), FR-014, FR-016, data-model.md *Synlighed for de andre butikker*.
// Kun åbne varer er med: en vare med ja forsvinder, og en kundeseddel uden åbne varer vises slet ikke.
// Kundens navn og telefon er aldrig med.
const varelinjeRepository = require('../persistence/varelinjeRepository');
const { hentButikOpslag, varelinjeTilVisning } = require('./visning');

async function hentTilButik(bruger) {
  const butikker = await hentButikOpslag();
  const raekker = await varelinjeRepository.hentForespoergslerTilButik(bruger.butikId);

  const kundesedler = new Map();
  for (const r of raekker) {
    if (!kundesedler.has(r.kundeseddelId)) {
      kundesedler.set(r.kundeseddelId, {
        kundeseddelId: r.kundeseddelId,
        oprettendeButik: butikker.get(r.oprettendeButikId),
        initialer: r.initialer,
        oprettet: r.oprettet,
        frist: r.frist,
        varelinjer: [],
      });
    }
    // Kun min egen butiks svar vises (fx "Du har svaret nej")
    const egetSvar = r.egetSvar
      ? [{ butikId: bruger.butikId, svar: r.egetSvar, kommentar: r.egenKommentar, tidspunkt: r.egetSvarTidspunkt }]
      : [];
    kundesedler.get(r.kundeseddelId).varelinjer.push(varelinjeTilVisning(r, butikker, egetSvar));
  }
  return [...kundesedler.values()];
}

module.exports = { hentTilButik };
