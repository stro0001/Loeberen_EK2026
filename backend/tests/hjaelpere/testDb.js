// Hjælpere til integrationstests (T033, research R12)
// nulstil(): tømmer alle tabeller undtagen butik. indlaesSeed(filnavn): kører en fil fra db/seeds/test/.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const db = require('../../src/persistence/db');

const TABELLER = ['sms_besked', 'notifikation', 'svar', 'varelinje', 'kundeseddel', 'vare'];

// Seedfilerne ligger i /app/db/seeds/test i containeren og i ../db/seeds/test lokalt
const SEED_MAPPER = [
  path.join(__dirname, '..', '..', 'db', 'seeds', 'test'),
  path.join(__dirname, '..', '..', '..', 'db', 'seeds', 'test'),
];

function tjekTestDb() {
  if (!process.env.TEST_DB_HOST || process.env.DB_HOST !== process.env.TEST_DB_HOST) {
    throw new Error(
      `Integrationstests må kun køre mod testdatabasen. DB_HOST er "${process.env.DB_HOST}", ` +
        `men skal være TEST_DB_HOST ("${process.env.TEST_DB_HOST}").`
    );
  }
}

async function nulstil() {
  tjekTestDb();
  const conn = await db.hentPool().getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const tabel of TABELLER) await conn.query(`TRUNCATE TABLE ${tabel}`);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally {
    conn.release();
  }
}

async function indlaesSeed(filnavn) {
  tjekTestDb();
  const mappe = SEED_MAPPER.find((m) => fs.existsSync(path.join(m, filnavn)));
  if (!mappe) throw new Error(`Seedfilen ${filnavn} findes ikke i db/seeds/test/`);
  const sql = fs.readFileSync(path.join(mappe, filnavn), 'utf8');

  // Egen forbindelse, fordi en seedfil indeholder flere SQL-sætninger
  const conn = await mysql.createConnection({ ...db.forbindelsesIndstillinger(), multipleStatements: true });
  try {
    await conn.query(sql);
  } finally {
    await conn.end();
  }
}

// Kaldes i afterAll, så Jest kan afslutte
const luk = () => db.luk();

module.exports = { nulstil, indlaesSeed, luk };
