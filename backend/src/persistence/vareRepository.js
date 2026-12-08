// DATALAG / persistence: varekataloget. Ét varenummer har ét varenavn (FR-011b).
// Kategorien hører ikke til varenummeret og ligger fortsat på varelinjen.
const { query } = require('./db');
const { tilCamel } = require('./mapning');

const KOLONNER = 'varenummer, varenavn, oprettet_af_butik_id, oprettet, rettet_af_butik_id, rettet';

async function hent(varenummer, conn = null) {
  const raekker = await query(`SELECT ${KOLONNER} FROM vare WHERE varenummer = ?`, [varenummer], conn);
  return tilCamel(raekker[0]);
}

// Opretter varen, hvis varenummeret er nyt. Findes det, beholdes det gemte navn.
// Returnerer det navn, der gælder. Skriver to butikker et nyt nummer samtidig, vinder den første.
async function sikr(conn, { varenummer, varenavn, butikId, tid }) {
  await query(
    `INSERT INTO vare (varenummer, varenavn, oprettet_af_butik_id, oprettet) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE varenummer = varenummer`,
    [varenummer, varenavn, butikId, tid],
    conn
  );
  return (await hent(varenummer, conn)).varenavn;
}

async function retNavn({ varenummer, varenavn, butikId, tid }) {
  const resultat = await query(
    'UPDATE vare SET varenavn = ?, rettet_af_butik_id = ?, rettet = ? WHERE varenummer = ?',
    [varenavn, butikId, tid, varenummer]
  );
  return resultat.affectedRows;
}

module.exports = { hent, sikr, retNavn };
