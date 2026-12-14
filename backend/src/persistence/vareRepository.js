// DATALAG / persistence: varekataloget. Ét stylenr har ét varenavn (FR-011b).
// Kategorien hører ikke til stylenummeret og ligger fortsat på varelinjen.
const { query } = require('./db');
const { tilCamel } = require('./mapning');

const KOLONNER = 'stylenr, varenavn, fra_sortiment, oprettet_af_butik_id, oprettet, rettet_af_butik_id, rettet';
const MAKS_FORSLAG = 20;

// MySQL giver BOOLEAN som 0/1
const tilVare = (raekke) => {
  const vare = tilCamel(raekke);
  if (vare) vare.fraSortiment = Boolean(vare.fraSortiment);
  return vare;
};

async function hent(stylenr, conn = null) {
  const raekker = await query(`SELECT ${KOLONNER} FROM vare WHERE stylenr = ?`, [stylenr], conn);
  return tilVare(raekker[0]);
}

// Søger på varenavn eller stylenr (FR-011b). Varer, hvor navnet starter med søgningen, kommer først.
async function soeg(tekst) {
  const sikker = tekst.replace(/[\\%_]/g, (tegn) => `\\${tegn}`); // % og _ skal søges som almindelige tegn
  const raekker = await query(
    `SELECT ${KOLONNER} FROM vare
     WHERE varenavn LIKE ? OR stylenr LIKE ?
     ORDER BY varenavn LIKE ? DESC, varenavn, stylenr
     LIMIT ${MAKS_FORSLAG}`,
    [`%${sikker}%`, `%${sikker}%`, `${sikker}%`]
  );
  return raekker.map(tilVare);
}

// Opretter varen, hvis stylenummeret er nyt. Findes det, beholdes det gemte navn.
// Returnerer det navn, der gælder. Skriver to butikker et nyt nummer samtidig, vinder den første.
async function sikr(conn, { stylenr, varenavn, butikId, tid }) {
  await query(
    `INSERT INTO vare (stylenr, varenavn, oprettet_af_butik_id, oprettet) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE stylenr = stylenr`,
    [stylenr, varenavn, butikId, tid],
    conn
  );
  return (await hent(stylenr, conn)).varenavn;
}

// Varer fra varesortimentet rettes aldrig (FR-011b)
async function retNavn({ stylenr, varenavn, butikId, tid }) {
  const resultat = await query(
    'UPDATE vare SET varenavn = ?, rettet_af_butik_id = ?, rettet = ? WHERE stylenr = ? AND fra_sortiment = 0',
    [varenavn, butikId, tid, stylenr]
  );
  return resultat.affectedRows;
}

module.exports = { hent, soeg, sikr, retNavn };
