// DATALAG / persistence: hvor de hashede adgangskoder ligger (fokusområde 9)
// De ligger i .env som ADGANGSKODE_<KODE>, fx ADGANGSKODE_RO og ADGANGSKODE_LEDELSE.
// .env committes ikke. Skal adgangskoderne senere ligge i fx en database eller et AD,
// er det kun denne fil, der skal ændres.
function hentHash(rolleKode) {
  return process.env[`ADGANGSKODE_${rolleKode}`] || null;
}

module.exports = { hentHash };
