// LOGIKLAG / persistence: SMS-beskeder til kunden (T018)
const { query } = require('./db');
const { tilCamel, tilCamelListe } = require('./mapning');

async function opret(conn, data) {
  const resultat = await query(
    'INSERT INTO sms_besked (kundeseddel_id, type, modtager, tekst, oprettet) VALUES (?, ?, ?, ?, ?)',
    [data.kundeseddelId, data.type, data.modtager, data.tekst, data.oprettet],
    conn
  );
  return resultat.insertId;
}

async function hentForKundeseddel(kundeseddelId, conn = null) {
  return tilCamelListe(
    await query('SELECT * FROM sms_besked WHERE kundeseddel_id = ? ORDER BY oprettet, id', [kundeseddelId], conn)
  );
}

async function hentVedId(id, conn = null) {
  const raekker = await query('SELECT * FROM sms_besked WHERE id = ?', [id], conn);
  return tilCamel(raekker[0]);
}

async function markerSendt(id, tid, conn = null) {
  await query('UPDATE sms_besked SET sendt = ?, fejl = NULL WHERE id = ?', [tid, id], conn);
}

async function markerFejl(id, fejl, conn = null) {
  await query('UPDATE sms_besked SET fejl = ? WHERE id = ?', [String(fejl).slice(0, 255), id], conn);
}

module.exports = { opret, hentForKundeseddel, hentVedId, markerSendt, markerFejl };
