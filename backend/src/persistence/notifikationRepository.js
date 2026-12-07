// LOGIKLAG / persistence: notifikationer (T017)
const { query } = require('./db');
const { tilCamelListe } = require('./mapning');

async function opret(conn, data) {
  const resultat = await query(
    `INSERT INTO notifikation (butik_id, type, kundeseddel_id, varelinje_id, tekst, oprettet)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.butikId, data.type, data.kundeseddelId, data.varelinjeId ?? null, data.tekst, data.oprettet],
    conn
  );
  return resultat.insertId;
}

async function opretForMange(conn, liste) {
  if (liste.length === 0) return 0;
  const vaerdier = liste.map((n) => [
    n.butikId,
    n.type,
    n.kundeseddelId,
    n.varelinjeId ?? null,
    n.tekst,
    n.oprettet,
  ]);
  const resultat = await query(
    `INSERT INTO notifikation (butik_id, type, kundeseddel_id, varelinje_id, tekst, oprettet) VALUES ?`,
    [vaerdier],
    conn
  );
  return resultat.affectedRows;
}

async function hentForButik(butikId, kunUlaeste = false) {
  const raekker = await query(
    `SELECT * FROM notifikation WHERE butik_id = ? ${kunUlaeste ? 'AND laest = 0' : ''}
     ORDER BY oprettet DESC, id DESC`,
    [butikId]
  );
  return tilCamelListe(raekker).map((n) => ({ ...n, laest: Boolean(n.laest) }));
}

// Markerer kun, hvis notifikationen tilhører butikken. Returnerer antal påvirkede rækker.
async function markerLaest(id, butikId) {
  const resultat = await query('UPDATE notifikation SET laest = 1 WHERE id = ? AND butik_id = ?', [
    id,
    butikId,
  ]);
  return resultat.affectedRows;
}

module.exports = { opret, opretForMange, hentForButik, markerLaest };
