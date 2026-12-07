// LOGIKLAG / business: butikker (T037). Bruges af login-siden og senere af ledelsens butiksvælger.
const butikRepository = require('../persistence/butikRepository');

async function hentAlle() {
  const butikker = await butikRepository.hentAlle();
  return butikker.map(({ id, kode, navn }) => ({ id, kode, navn }));
}

module.exports = { hentAlle };
