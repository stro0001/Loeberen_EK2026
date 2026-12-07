// LOGIKLAG / business: simuleret login (T035, US1, FR-001, FR-003, research R7)
// Der findes ingen faste brugere: rolle, navn og password skal blot være udfyldt.
// Password bruges kun til at tjekke, at feltet er udfyldt, og gemmes ikke.
const butikRepository = require('../persistence/butikRepository');
const { ValideringsFejl } = require('./fejl');

const LEDELSE = 'LEDELSE';

const erTom = (vaerdi) => typeof vaerdi !== 'string' || vaerdi.trim() === '';

async function logPaa({ rolle, navn, password } = {}) {
  const felter = [];
  if (erTom(rolle)) felter.push({ felt: 'rolle', besked: 'Vælg din butik eller Ledelse' });
  if (erTom(navn)) felter.push({ felt: 'navn', besked: 'Skriv dit navn' });
  if (erTom(password)) felter.push({ felt: 'password', besked: 'Skriv et password' });
  if (felter.length) throw new ValideringsFejl(felter, 'Udfyld alle felter for at logge på');

  const rolleKode = rolle.trim().toUpperCase();
  const bruger = { navn: navn.trim() };

  if (rolleKode === LEDELSE) {
    return { ...bruger, rolle: 'ledelse', butikId: null, butik: null };
  }

  const butik = await butikRepository.hentVedKode(rolleKode);
  if (!butik) {
    throw new ValideringsFejl([{ felt: 'rolle', besked: 'Ukendt butik' }], 'Udfyld alle felter for at logge på');
  }
  return {
    ...bruger,
    rolle: 'butik',
    butikId: butik.id,
    butik: { id: butik.id, kode: butik.kode, navn: butik.navn },
  };
}

module.exports = { logPaa };
