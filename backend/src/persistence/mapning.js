// LOGIKLAG / persistence: snake_case (database) -> camelCase (JS/JSON), research R13.
// Datoer bliver til ISO-tekst, så de passer til OpenAPI-formatet date-time.

function tilCamel(raekke) {
  if (!raekke) return null;
  const resultat = {};
  for (const [noegle, vaerdi] of Object.entries(raekke)) {
    const camel = noegle.replace(/_([a-z])/g, (_, bogstav) => bogstav.toUpperCase());
    resultat[camel] = vaerdi instanceof Date ? vaerdi.toISOString() : vaerdi;
  }
  return resultat;
}

const tilCamelListe = (raekker) => raekker.map(tilCamel);

module.exports = { tilCamel, tilCamelListe };
