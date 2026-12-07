// LOGIKLAG / persistence: svar (T016)
const { query } = require('./db');
const { tilCamelListe } = require('./mapning');

// Kaster ER_DUP_ENTRY, hvis butikken allerede har svaret på varen (UNIQUE)
async function opret(conn, data) {
  const resultat = await query(
    'INSERT INTO svar (varelinje_id, butik_id, svar, kommentar, tidspunkt) VALUES (?, ?, ?, ?, ?)',
    [data.varelinjeId, data.butikId, data.svar, data.kommentar ?? null, data.tidspunkt],
    conn
  );
  return resultat.insertId;
}

// Svar på en vare med butikkens kode og navn
async function hentForVarelinje(varelinjeId, conn = null) {
  return tilCamelListe(
    await query(
      `SELECT s.*, b.kode AS butik_kode, b.navn AS butik_navn
       FROM svar s JOIN butik b ON b.id = s.butik_id
       WHERE s.varelinje_id = ? ORDER BY s.tidspunkt, s.id`,
      [varelinjeId],
      conn
    )
  );
}

async function taelNej(conn, varelinjeId) {
  const raekker = await query(
    "SELECT COUNT(*) AS antal FROM svar WHERE varelinje_id = ? AND svar = 'nej'",
    [varelinjeId],
    conn
  );
  return Number(raekker[0].antal);
}

module.exports = { opret, hentForVarelinje, taelNej };
