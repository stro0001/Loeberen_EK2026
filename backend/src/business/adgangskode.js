// LOGIKLAG / business: hash og tjek af adgangskoder (fokusområde 9, FR-001)
// Adgangskoder gemmes aldrig i klartekst, kun som "scrypt:<salt>:<hash>" (hex).
// scrypt er indbygget i Node (crypto), så der er ingen ekstra afhængigheder.
const crypto = require('node:crypto');

const NOEGLELAENGDE = 64;

function hashAdgangskode(adgangskode) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(adgangskode, salt, NOEGLELAENGDE);
  return `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`;
}

// Sammenligner i konstant tid, så svartiden ikke afslører, hvor tæt et gæt var
function adgangskodeErRigtig(adgangskode, gemt) {
  const [metode, saltHex, hashHex] = String(gemt || '').split(':');
  if (metode !== 'scrypt' || !saltHex || !hashHex) return false;
  const forventet = Buffer.from(hashHex, 'hex');
  const faktisk = crypto.scryptSync(adgangskode, Buffer.from(saltHex, 'hex'), forventet.length);
  return forventet.length === faktisk.length && crypto.timingSafeEqual(forventet, faktisk);
}

module.exports = { hashAdgangskode, adgangskodeErRigtig };
