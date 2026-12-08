// LOGIKLAG / persistence: SQL til ledelsens nøgletal (T094 US13, T100 US14, FR-026 til FR-028)
// filter = { fra: Date|null, tilFoer: Date|null, butikId: number|null }
// Perioden afgrænses på kundesedlens oprettelsestidspunkt (fra <= oprettet < tilFoer).
// "Forsendelse" = en vare, som en butik har sagt ja til og derfor sender (varelinje.afsender_butik_id).
const { query } = require('./db');

function periode(filter) {
  const dele = [];
  const params = [];
  if (filter.fra) {
    dele.push('k.oprettet >= ?');
    params.push(filter.fra);
  }
  if (filter.tilFoer) {
    dele.push('k.oprettet < ?');
    params.push(filter.tilFoer);
  }
  return { sql: dele.length ? ` AND ${dele.join(' AND ')}` : '', params };
}

// Kundesedler oprettet af den valgte butik (eller hele kæden)
function oprettetAf(filter) {
  return filter.butikId ? { sql: ' AND k.oprettende_butik_id = ?', params: [filter.butikId] } : { sql: '', params: [] };
}

async function antalForespoergsler(filter) {
  const p = periode(filter);
  const b = oprettetAf(filter);
  const [r] = await query(`SELECT COUNT(*) AS antal FROM kundeseddel k WHERE 1 = 1${p.sql}${b.sql}`, [
    ...p.params,
    ...b.params,
  ]);
  return Number(r.antal);
}

// For én butik: de varer, butikken selv har sendt
async function antalForsendelser(filter) {
  const p = periode(filter);
  const b = filter.butikId ? { sql: ' AND v.afsender_butik_id = ?', params: [filter.butikId] } : { sql: '', params: [] };
  const [r] = await query(
    `SELECT COUNT(*) AS antal FROM varelinje v JOIN kundeseddel k ON k.id = v.kundeseddel_id
     WHERE v.afsender_butik_id IS NOT NULL${p.sql}${b.sql}`,
    [...p.params, ...b.params]
  );
  return Number(r.antal);
}

// Alle 7 butikker sorteret efter antal sendte (kolonne = 'v.afsender_butik_id')
// eller modtagne varer (kolonne = 'k.oprettende_butik_id'). Butikker uden varer får 0.
async function butikkerSorteret(filter, kolonne) {
  const p = periode(filter);
  const raekker = await query(
    `SELECT b.id, b.kode, b.navn, COALESCE(x.antal, 0) AS antal
     FROM butik b
     LEFT JOIN (
       SELECT ${kolonne} AS butik_id, COUNT(*) AS antal
       FROM varelinje v JOIN kundeseddel k ON k.id = v.kundeseddel_id
       WHERE v.afsender_butik_id IS NOT NULL${p.sql}
       GROUP BY ${kolonne}
     ) x ON x.butik_id = b.id
     ORDER BY antal DESC, b.sorteringsorden`,
    p.params
  );
  return raekker.map((r) => ({ butik: { id: r.id, kode: r.kode, navn: r.navn }, antal: Number(r.antal) }));
}

const senderMest = (filter) => butikkerSorteret(filter, 'v.afsender_butik_id');
const modtagerMest = (filter) => butikkerSorteret(filter, 'k.oprettende_butik_id');

// Top 10 pr. varenummer og kategori (antal varelinjer)
async function mestEfterspurgte(filter) {
  const p = periode(filter);
  const b = oprettetAf(filter);
  const raekker = await query(
    // Pr. varenummer og kategori. Navnet hentes fra varekataloget, så det er ens overalt (FR-011b)
    `SELECT va.varenummer, va.varenavn, v.kategori, COUNT(*) AS antal
     FROM varelinje v
     JOIN vare va ON va.varenummer = v.varenummer
     JOIN kundeseddel k ON k.id = v.kundeseddel_id
     WHERE 1 = 1${p.sql}${b.sql}
     GROUP BY va.varenummer, va.varenavn, v.kategori
     ORDER BY antal DESC, va.varenummer
     LIMIT 5`,
    [...p.params, ...b.params]
  );
  return raekker.map((r) => ({ ...r, antal: Number(r.antal) }));
}

async function statusFordeling(filter) {
  const p = periode(filter);
  const b = oprettetAf(filter);
  return query(
    `SELECT v.status, COUNT(*) AS antal FROM varelinje v JOIN kundeseddel k ON k.id = v.kundeseddel_id
     WHERE 1 = 1${p.sql}${b.sql} GROUP BY v.status`,
    [...p.params, ...b.params]
  );
}

// Gennemsnitlig tid i timer fra oprettelse til det ja-svar, der gjorde butikken til afsender
async function gnsTimerTilJa(filter) {
  const p = periode(filter);
  const b = oprettetAf(filter);
  const [r] = await query(
    `SELECT AVG(TIMESTAMPDIFF(SECOND, k.oprettet, s.tidspunkt)) / 3600 AS timer
     FROM svar s
     JOIN varelinje v ON v.id = s.varelinje_id AND v.afsender_butik_id = s.butik_id
     JOIN kundeseddel k ON k.id = v.kundeseddel_id
     WHERE s.svar = 'ja'${p.sql}${b.sql}`,
    [...p.params, ...b.params]
  );
  return r.timer === null ? null : Number(r.timer);
}

module.exports = {
  antalForespoergsler,
  antalForsendelser,
  senderMest,
  modtagerMest,
  mestEfterspurgte,
  statusFordeling,
  gnsTimerTilJa,
};
