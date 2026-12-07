// LOGIKLAG / persistence: forbindelse til MySQL (T012, research R4)
// Én pool for hele backend. Alle queries bruger ?-parametre.
const mysql = require('mysql2/promise');

let pool;

// Fælles indstillinger (bruges også af tests/hjaelpere/testDb.js)
function forbindelsesIndstillinger() {
  return {
    host: process.env.DB_HOST,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    timezone: 'Z', // alle DATETIME gemmes og læses som UTC
    charset: 'utf8mb4',
    // MySQL 8 (caching_sha2_password) kræver serverens offentlige nøgle ved første login uden TLS.
    // Forbindelsen går kun over Docker-netværket mellem backend og db, så det er acceptabelt her.
    allowPublicKeyRetrieval: true,
  };
}

function hentPool() {
  if (!pool) {
    pool = mysql.createPool({ ...forbindelsesIndstillinger(), waitForConnections: true, connectionLimit: 10 });
  }
  return pool;
}

// Kør en query. `conn` er valgfri: uden den bruges poolen.
async function query(sql, params = [], conn = null) {
  const [resultat] = await (conn || hentPool()).query(sql, params);
  return resultat;
}

// Kører fn(conn) i én transaktion. Fejler fn, rulles alt tilbage.
async function medTransaktion(fn) {
  const conn = await hentPool().getConnection();
  try {
    await conn.beginTransaction();
    const resultat = await fn(conn);
    await conn.commit();
    return resultat;
  } catch (fejl) {
    await conn.rollback();
    throw fejl;
  } finally {
    conn.release();
  }
}

async function luk() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = { forbindelsesIndstillinger, hentPool, query, medTransaktion, luk };
