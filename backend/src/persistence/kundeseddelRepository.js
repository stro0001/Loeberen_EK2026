// LOGIKLAG / persistence: kundesedler (T014)
const { query } = require('./db');
const { tilCamel, tilCamelListe } = require('./mapning');
const varelinjeRepository = require('./varelinjeRepository');

async function opret(conn, data) {
  const resultat = await query(
    `INSERT INTO kundeseddel
       (oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.oprettendeButikId, data.initialer, data.kundeNavn, data.kundeTelefon, data.oprettet, data.frist],
    conn
  );
  return resultat.insertId;
}

// Én kundeseddel med dens varelinjer
async function hentVedId(id, conn = null) {
  const raekker = await query('SELECT * FROM kundeseddel WHERE id = ?', [id], conn);
  const kundeseddel = tilCamel(raekker[0]);
  if (!kundeseddel) return null;
  kundeseddel.varelinjer = await varelinjeRepository.hentForKundeseddel(id, conn);
  return kundeseddel;
}

// Butikkens egne kundesedler, nyeste først (uden varelinjer)
async function hentForButik(butikId) {
  return tilCamelListe(
    await query(
      'SELECT * FROM kundeseddel WHERE oprettende_butik_id = ? ORDER BY oprettet DESC, id DESC',
      [butikId]
    )
  );
}

async function saetAfsluttet(id, tid, conn = null) {
  const resultat = await query(
    'UPDATE kundeseddel SET afsluttet = ? WHERE id = ? AND afsluttet IS NULL',
    [tid, id],
    conn
  );
  return resultat.affectedRows;
}

// Kunden har hentet varerne (fase 5 -> afsluttet)
async function saetAfhentet(id, tid, conn = null) {
  const resultat = await query(
    'UPDATE kundeseddel SET afhentet = ? WHERE id = ? AND afhentet IS NULL',
    [tid, id],
    conn
  );
  return resultat.affectedRows;
}

// Kundesedler, der blev afsluttet før `graense` og ikke er anonymiseret endnu (FR-032)
async function hentTilAnonymisering(graense) {
  return tilCamelListe(
    await query(
      'SELECT * FROM kundeseddel WHERE afsluttet IS NOT NULL AND afsluttet <= ? AND anonymiseret IS NULL',
      [graense]
    )
  );
}

// Rydder kundens persondata på kundesedlen og i dens SMS'er (data-model.md *Anonymisering*)
async function anonymiser(conn, id, tid) {
  await query(
    'UPDATE kundeseddel SET kunde_navn = NULL, kunde_telefon = NULL, anonymiseret = ? WHERE id = ?',
    [tid, id],
    conn
  );
  await query(
    "UPDATE sms_besked SET modtager = NULL, tekst = '[anonymiseret]' WHERE kundeseddel_id = ?",
    [id],
    conn
  );
}

module.exports = { opret, hentVedId, hentForButik, saetAfsluttet, saetAfhentet, hentTilAnonymisering, anonymiser };
