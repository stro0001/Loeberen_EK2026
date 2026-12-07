// LOGIKLAG / persistence: butikker (T013)
const { query } = require('./db');
const { tilCamel, tilCamelListe } = require('./mapning');

const KOLONNER = 'id, kode, navn, sorteringsorden';

async function hentAlle() {
  return tilCamelListe(await query(`SELECT ${KOLONNER} FROM butik ORDER BY sorteringsorden`));
}

async function hentVedKode(kode) {
  const raekker = await query(`SELECT ${KOLONNER} FROM butik WHERE kode = ?`, [kode]);
  return tilCamel(raekker[0]);
}

async function hentVedId(id) {
  const raekker = await query(`SELECT ${KOLONNER} FROM butik WHERE id = ?`, [id]);
  return tilCamel(raekker[0]);
}

module.exports = { hentAlle, hentVedKode, hentVedId };
