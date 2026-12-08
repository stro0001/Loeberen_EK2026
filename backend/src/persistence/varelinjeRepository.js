// LOGIKLAG / persistence: varelinjer (T015)
const { query } = require('./db');
const { tilCamel, tilCamelListe } = require('./mapning');

// Varenavnet ligger kun i varekataloget (tabellen vare) og hentes altid derfra (FR-011b)
const MED_NAVN = 'SELECT v.*, va.varenavn FROM varelinje v JOIN vare va ON va.varenummer = v.varenummer';

async function opret(conn, data) {
  const resultat = await query(
    `INSERT INTO varelinje
       (kundeseddel_id, kategori, varenummer, antal, bemaerkning, stoerrelse, koen, farve, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.kundeseddelId,
      data.kategori,
      data.varenummer,
      data.antal ?? 1,
      data.bemaerkning ?? null,
      data.stoerrelse ?? null,
      data.koen ?? null,
      data.farve ?? null,
      data.note ?? null,
    ],
    conn
  );
  return resultat.insertId;
}

async function hentVedId(id, conn = null) {
  const raekker = await query(`${MED_NAVN} WHERE v.id = ?`, [id], conn);
  return tilCamel(raekker[0]);
}

// Låser varen resten af transaktionen, så svar på samme vare behandles ét ad gangen
// (fx to samtidige "sidste nej" eller to samtidige ja, research R5)
async function laasVedId(conn, id) {
  const raekker = await query(`${MED_NAVN} WHERE v.id = ? FOR UPDATE OF v`, [id], conn);
  return tilCamel(raekker[0]);
}

async function hentForKundeseddel(kundeseddelId, conn = null) {
  return tilCamelListe(
    await query(`${MED_NAVN} WHERE v.kundeseddel_id = ? ORDER BY v.id`, [kundeseddelId], conn)
  );
}

// "Første ja vinder" (research R5): opdaterer kun, hvis varen stadig er åben.
// Returnerer antal påvirkede rækker (0 = en anden butik nåede først).
async function saetStatusHvisAaben(conn, id, nyStatus, afsenderButikId, tid) {
  const resultat = await query(
    `UPDATE varelinje SET status = ?, afsender_butik_id = ?, status_aendret = ?
     WHERE id = ? AND status = 'aaben'`,
    [nyStatus, afsenderButikId, tid, id],
    conn
  );
  return resultat.affectedRows;
}

// Generelt statusskift, kun hvis varen har statussen `fraStatus` (data-model.md *Tilstandsdiagram*)
async function saetStatus(conn, id, fraStatus, tilStatus, tid) {
  const resultat = await query(
    'UPDATE varelinje SET status = ?, status_aendret = ? WHERE id = ? AND status = ?',
    [tilStatus, tid, id, fraStatus],
    conn
  );
  return resultat.affectedRows;
}

// Åbne varer, hvor kundesedlens frist er passeret (US11)
async function hentAabneMedFristFoer(nu) {
  return tilCamelListe(
    await query(
      `${MED_NAVN}
       JOIN kundeseddel k ON k.id = v.kundeseddel_id
       WHERE v.status = 'aaben' AND k.frist <= ?
       ORDER BY v.kundeseddel_id, v.id`,
      [nu]
    )
  );
}

// Åbne varer fra de andre butikkers kundesedler, med min butiks eget svar (FR-014, FR-016).
// Kun status 'aaben' er med: en vare med ja forsvinder hos de andre butikker.
async function hentForespoergslerTilButik(butikId) {
  return tilCamelListe(
    await query(
      `SELECT v.*, va.varenavn,
              k.oprettende_butik_id, k.initialer, k.oprettet, k.frist,
              s.svar AS eget_svar, s.kommentar AS egen_kommentar, s.tidspunkt AS eget_svar_tidspunkt
       FROM varelinje v
       JOIN vare va ON va.varenummer = v.varenummer
       JOIN kundeseddel k ON k.id = v.kundeseddel_id
       LEFT JOIN svar s ON s.varelinje_id = v.id AND s.butik_id = ?
       WHERE v.status = 'aaben' AND k.oprettende_butik_id <> ?
       ORDER BY k.oprettet DESC, v.kundeseddel_id DESC, v.id`,
      [butikId, butikId]
    )
  );
}

module.exports = {
  opret,
  hentVedId,
  laasVedId,
  hentForKundeseddel,
  saetStatusHvisAaben,
  saetStatus,
  hentAabneMedFristFoer,
  hentForespoergslerTilButik,
};
