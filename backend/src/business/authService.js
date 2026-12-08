// LOGIKLAG / business: login (T035, US1, FR-001, FR-003, research R7)
// Hver butik og ledelsen har sin egen adgangskode. Den tjekkes mod en hash fra .env (fokusområde 9).
// Der logges ind som butik (eller ledelse), ikke som person, så sessionens navn er butikkens navn.
const butikRepository = require('../persistence/butikRepository');
const adgangskodeKilde = require('../persistence/adgangskodeKilde');
const { adgangskodeErRigtig } = require('./adgangskode');
const { ValideringsFejl, IkkeLoggetPaaFejl } = require('./fejl');

// Samme besked uanset om koden er forkert eller ikke sat op, så svaret ikke afslører noget
const FORKERT = 'Forkert adgangskode';

function tjekAdgangskode(rolleKode, password) {
  const hash = adgangskodeKilde.hentHash(rolleKode);
  // Mangler der en kode i .env, kan rollen ikke logge ind (fail closed)
  if (!hash || !adgangskodeErRigtig(password, hash)) throw new IkkeLoggetPaaFejl(FORKERT);
}

const LEDELSE = 'LEDELSE';

const erTom = (vaerdi) => typeof vaerdi !== 'string' || vaerdi.trim() === '';

async function logPaa({ rolle, password } = {}) {
  const felter = [];
  if (erTom(rolle)) felter.push({ felt: 'rolle', besked: 'Vælg din butik eller Ledelse' });
  if (erTom(password)) felter.push({ felt: 'password', besked: 'Skriv en adgangskode' });
  if (felter.length) throw new ValideringsFejl(felter, 'Udfyld alle felter for at logge på');

  const rolleKode = rolle.trim().toUpperCase();

  if (rolleKode === LEDELSE) {
    tjekAdgangskode(LEDELSE, password);
    return { navn: 'Ledelse', rolle: 'ledelse', butikId: null, butik: null };
  }

  const butik = await butikRepository.hentVedKode(rolleKode);
  if (!butik) {
    throw new ValideringsFejl([{ felt: 'rolle', besked: 'Ukendt butik' }], 'Udfyld alle felter for at logge på');
  }
  tjekAdgangskode(butik.kode, password);
  return {
    navn: butik.navn,
    rolle: 'butik',
    butikId: butik.id,
    butik: { id: butik.id, kode: butik.kode, navn: butik.navn },
  };
}

module.exports = { logPaa };
