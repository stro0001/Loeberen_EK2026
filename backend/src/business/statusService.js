// LOGIKLAG / business: markér en vare som modtaget (T073, US8, FR-019, data-model.md *Tilstandsdiagram*)
// Kun fra afventer_modtagelse til modtaget. Giver ingen notifikation (butikken gør det selv).
const { medTransaktion } = require('../persistence/db');
const kundeseddelRepository = require('../persistence/kundeseddelRepository');
const varelinjeRepository = require('../persistence/varelinjeRepository');
const svarRepository = require('../persistence/svarRepository');
const { hentButikOpslag, varelinjeTilVisning } = require('./visning');
const { IkkeFundetFejl, IngenAdgangFejl, KonfliktFejl } = require('./fejl');

async function markerModtaget(bruger, varelinjeId, nu) {
  const vare = await varelinjeRepository.hentVedId(varelinjeId);
  if (!vare) throw new IkkeFundetFejl('Varen findes ikke');
  const kundeseddel = await kundeseddelRepository.hentVedId(vare.kundeseddelId);
  if (kundeseddel.oprettendeButikId !== bruger.butikId) {
    throw new IngenAdgangFejl('Kun den butik, der oprettede kundesedlen, kan markere varen som modtaget');
  }

  await medTransaktion(async (conn) => {
    const opdateret = await varelinjeRepository.saetStatus(conn, varelinjeId, 'afventer_modtagelse', 'modtaget', nu);
    if (opdateret === 0) {
      throw new KonfliktFejl('Kun varer, der afventer modtagelse, kan markeres som modtaget');
    }
  });

  const butikker = await hentButikOpslag();
  return varelinjeTilVisning(
    await varelinjeRepository.hentVedId(varelinjeId),
    butikker,
    await svarRepository.hentForVarelinje(varelinjeId)
  );
}

module.exports = { markerModtaget };
