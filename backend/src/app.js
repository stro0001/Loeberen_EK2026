// LOGIKLAG / presentation: Express-opsætning (T027, constitution 3.3, research R6 og R7)
// Rækkefølge: JSON -> session -> Swagger UI -> adgang -> OpenAPI-validator -> routes -> fejlhandler.
const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const swaggerUi = require('swagger-ui-express');
const OpenApiValidator = require('express-openapi-validator');
const YAML = require('yaml');
const { routes, adgang } = require('./presentation/routes');
const { AppFejl } = require('./business/fejl');

const OPENAPI_STI = path.join(__dirname, '..', 'openapi.yaml');
const openapi = YAML.parse(fs.readFileSync(OPENAPI_STI, 'utf8'));

// Danske feltnavne til fejl fra OpenAPI-validatoren
const ETIKETTER = {
  rolle: 'Butik eller rolle',
  navn: 'Navn',
  password: 'Password',
  initialer: 'Dine initialer',
  kundeNavn: 'Kundens navn',
  kundeTelefon: 'Kundens telefonnummer',
  varelinjer: 'Varer',
  kategori: 'Kategori',
  varenummer: 'Varenummer',
  varenavn: 'Varenavn',
  antal: 'Antal',
  bemaerkning: 'Bemærkning',
  stoerrelse: 'Størrelse',
  koen: 'Køn',
  farve: 'Farve',
  note: 'Note',
  svar: 'Svar',
  kommentar: 'Kommentar',
  tekst: 'Tekst',
};

function oversaetValideringsfejl(e) {
  // "/body/varelinjer/0/varenummer" -> "varelinjer[0].varenummer"
  const dele = (e.path || '')
    .replace(/^[./]?(body|query|params|path)[./]?/, '')
    .split(/[./]/)
    .filter(Boolean);
  const felt =
    dele.reduce((sti, del) => (/^\d+$/.test(del) ? `${sti}[${del}]` : sti ? `${sti}.${del}` : del), '') ||
    'forespørgsel';
  const sidste = [...dele].reverse().find((del) => !/^\d+$/.test(del)) || '';
  const etiket = ETIKETTER[sidste] || sidste || 'Forespørgslen';

  const kode = e.errorCode || '';
  let besked = 'er ugyldig';
  if (kode.startsWith('required') || kode.startsWith('minLength')) besked = 'skal udfyldes';
  else if (kode.startsWith('minItems')) besked = 'skal have mindst én';
  else if (kode.startsWith('maxLength')) besked = 'er for lang';
  else if (kode.startsWith('pattern')) besked = 'har et ugyldigt format';
  else if (kode.startsWith('enum')) besked = 'har en ugyldig værdi';
  else if (kode.startsWith('type')) besked = 'har en forkert type';
  else if (kode.startsWith('minimum')) besked = 'er for lille';
  return { felt, besked: `${etiket} ${besked}` };
}

function lavApp() {
  const app = express();

  app.use(express.json());
  app.use(
    session({
      secret: process.env.SESSION_SECRET || 'kun-til-udvikling',
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'lax' },
    })
  );

  // Swagger UI på /api/docs (constitution 3.3)
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  // Adgangskontrol (FR-003) før validering: uden login eller med forkert rolle er svaret altid 401/403
  app.use('/api', adgang);

  // Kontrakten validerer alle requests og responses (research R6).
  // Adgang tjekkes af middleware/adgang.js, ikke af validatoren.
  app.use(
    OpenApiValidator.middleware({
      apiSpec: OPENAPI_STI,
      validateRequests: { allErrors: true }, // vis alle fejl på én gang (FR-011)
      validateResponses: true,
      validateSecurity: false,
      ignorePaths: /^\/api\/docs/,
    })
  );

  app.use('/api', routes);

  // Stier i kontrakten, som endnu ikke er bygget
  app.use((req, res) => res.status(404).json({ fejl: 'Findes ikke' }));

  // Fejlhandler: oversætter fejlklasser og valideringsfejl til { fejl, felter? }
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof AppFejl) {
      const krop = { fejl: err.message };
      if (err.felter?.length) krop.felter = err.felter;
      return res.status(err.status).json(krop);
    }
    // Fejl fra express-openapi-validator
    if (err.status && Array.isArray(err.errors)) {
      if (err.status === 400) {
        return res.status(400).json({
          fejl: 'Der mangler oplysninger, eller nogle felter er ugyldige',
          felter: err.errors.map(oversaetValideringsfejl),
        });
      }
      if (err.status === 404) return res.status(404).json({ fejl: 'Findes ikke' });
      if (err.status === 405) return res.status(405).json({ fejl: 'Metoden er ikke tilladt' });
      if (err.status === 415) return res.status(415).json({ fejl: 'Forkert indholdstype' });
    }
    console.error(err);
    return res.status(500).json({ fejl: 'Der opstod en fejl på serveren' });
  });

  return app;
}

module.exports = { lavApp };
