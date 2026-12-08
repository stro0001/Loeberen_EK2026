# Research: Vareforespørgsel mellem butikker

**Fase**: 0 (Outline & Research) | **Dato**: 2026-12-07 | **Plan**: [plan.md](./plan.md)

Hvert punkt har formatet **Beslutning / Begrundelse / Alternativer**. Gruppens egne valg er markeret
med *(gruppen)*, og valg, som gruppen overlod til planen, er markeret med *(planen)*.

---

## R1. Backend: Node.js + Express *(gruppen)*

- **Beslutning**: Node.js 20 LTS med Express 4.
- **Begrundelse**: Det er den stak, der bruges i undervisningens `example-node`
  (lagdelt arkitektur, mysql2, docker-compose). Express er let, og gruppen kender det.
- **Alternativer**: Python + FastAPI (også brugt i undervisningen, men gruppen valgte Node).

## R2. Lagdeling i backend *(planen)*

- **Beslutning**: Mapperne hedder som i undervisningen:
  `presentation/` (routes + controllers, HTTP), `business/` (services med forretningsregler) og
  `persistence/` (repositories med SQL). Afhængigheder peger kun nedad:
  presentation → business → persistence → MySQL.
- **Begrundelse**: Constitution 3.1 kræver 3-lags arkitektur med afhængigheder nedad. Samme navne som i
  undervisningen gør det let at forklare til eksamen. Forretningsregler (fx "første ja vinder",
  "6 × nej = ikke tilgængelig") ligger ét sted og kan unit-testes uden HTTP og database.
- **Alternativer**: Alt i routes (svært at teste og bryder lagdelingen), eller MVC med "models"
  (passer dårligere til rå SQL).

## R3. Frontend: ren HTML, CSS og JS *(gruppen)*

- **Beslutning**: Statiske sider (`login.html`, `butik.html`, `ledelse.html`) med vanilla JS-moduler, som
  kun taler med backend via `fetch('/api/...')`. Frontend-containeren er en lille Express-server, der
  serverer filerne og videresender `/api/*` til backend (reverse proxy).
- **Begrundelse**: Gruppens valg. Med en proxy ligger frontend og API på samme adresse
  (`localhost:8080`), så session-cookien virker uden CORS-opsætning. Frontend afhænger stadig kun af
  backend (3.1).
- **Alternativer**: Kald direkte fra `localhost:8080` til `localhost:3000` (kræver CORS med
  credentials og `SameSite`-opsætning), nginx som proxy (et værktøj mere at lære).

## R4. Databaseadgang: rå SQL med mysql2 *(gruppen)*

- **Beslutning**: `mysql2/promise` med connection pool og **kun parametriserede queries** (`?`).
  Skemaet ligger i `db/schema.sql`, og MySQL kører det automatisk ved første opstart
  (`/docker-entrypoint-initdb.d`).
- **Begrundelse**: Kendt fra undervisningen, og SQL'en er synlig, hvilket gør nøgletals-forespørgsler
  (GROUP BY, perioder) lette at skrive og forklare. Parametre beskytter mod SQL-injection.
- **Alternativer**: Sequelize/Prisma (mere magi, mere at lære).

## R5. "Første ja vinder" ved samtidige svar *(planen)*

- **Beslutning**: Et ja-svar sker i én transaktion med en betinget opdatering:
  `UPDATE varelinje SET status='afventer_modtagelse', afsender_butik_id=? WHERE id=? AND status='aaben'`.
  Påvirkes 0 rækker, var varen allerede løst, og API'et svarer `409 Conflict`. Tabellen `svar` har
  desuden `UNIQUE (varelinje_id, butik_id)`, så en butik kun kan svare én gang pr. vare.
- **Begrundelse**: Opfylder edge casen om to næsten samtidige ja-svar uden låse i applikationen.
- **Alternativer**: `SELECT … FOR UPDATE` (virker også, men er mere kode).

## R6. OpenAPI / Swagger: contract-first *(planen, gruppen: "det der giver bedst mening")*

- **Beslutning**: `backend/openapi.yaml` skrives først (startversion i
  [contracts/openapi.yaml](./contracts/openapi.yaml)). Backend serverer den med `swagger-ui-express` på
  `/api/docs` og validerer alle requests og responses mod den med `express-openapi-validator`.
- **Begrundelse**: Constitution 3.3 kræver, at dokumentationen "stemmer overens med implementeringen".
  Når den samme fil både vises i Swagger og bruges til validering, kan de to ikke glide fra hinanden: et
  endpoint, der ikke står i filen, giver en fejl. Frontend- og backend-folk kan desuden arbejde
  parallelt ud fra kontrakten.
- **Alternativer**: Generere OpenAPI ud fra JSDoc-kommentarer (`swagger-jsdoc`). Det er nemt at starte
  med, men kommentarerne kan nemt komme ud af trit med koden.

## R7. Login: én adgangskode pr. rolle med server-side sessions *(gruppen + planen)*

- **Beslutning** *(gruppen)*: Brugeren vælger rolle (7 butikker eller Ledelse) og skriver rollens
  adgangskode. Oprindeligt (2026-12-07) blev en vilkårlig adgangskode accepteret. Ændret 2026-12-08:
  intet navnefelt, sessionens navn er butikkens navn (eller "Ledelse"), og hver rolle har sin egen
  adgangskode (fokusområde 9). Ellers kunne alle vælge Ledelse og se nøgletallene, så de to målgruppers
  forskellige rettigheder ikke kunne håndhæves. Personlige brugere er fravalgt, da medarbejderne deler
  butikkens kasse.
- **Beslutning** *(planen)*: Adgangskoderne ligger som `ADGANGSKODE_<KODE>` i `.env` (fx
  `ADGANGSKODE_RO`, `ADGANGSKODE_LEDELSE`) i formatet `scrypt:<salt>:<hash>`. Klarteksten findes
  ikke på serveren. Tjekket sker i `business/adgangskode.js` med `crypto.timingSafeEqual`. Hashen hentes
  i `persistence/adgangskodeKilde.js`, så kun den fil skal ændres, hvis koderne flyttes til en database
  eller et AD. Mangler en kode, kan rollen ikke logge ind (fail closed). Forkert kode giver 401 med
  samme besked uanset årsag. Nye koder laves med `backend/scripts/lavAdgangskoder.js`.
- **Ved læk af en adgangskode**: kør scriptet for den rolle, indsæt den nye linje i `.env`, og genstart
  backend. Den gamle kode virker straks ikke længere. Er sessionsnøglen (`SESSION_SECRET`) lækket,
  skiftes den på samme måde, hvilket logger alle ud.
- **Beslutning** *(planen)*: **Server-side sessions** med `express-session` og en `httpOnly`-cookie
  (`SameSite=Lax`). Sessionen gemmer `{ rolle, butikId, navn }`. Middleware `kraeverButik` og
  `kraeverLedelse` beskytter endpoints. Password gemmes ikke.
- **Begrundelse for sessions frem for JWT**:
  1. **Enklere i ren JS**: browseren sender cookien automatisk. Med JWT skal frontend selv gemme
     tokenet og sætte `Authorization`-header på hvert kald.
  2. **Sikrere som standard**: en `httpOnly`-cookie kan ikke læses af JavaScript. Et JWT i
     `localStorage` kan stjæles ved XSS.
  3. **Log ud virker med det samme**: sessionen slettes på serveren. Et JWT er gyldigt, til det udløber.
  4. JWT's fordel (ingen server-state, flere servere) er ikke relevant med én backend-container.
- **Session-store**: Standard `MemoryStore`. Sessioner forsvinder, når backend genstartes, hvilket er
  acceptabelt i en simulation (man logger bare på igen).
- **Hashing (scrypt frem for bcrypt)**: scrypt er indbygget i Node (`crypto`), så der kommer ingen ny
  afhængighed eller native build i Docker. Hashen indeholder heller ingen `$`-tegn, som docker compose
  ellers forsøger at fortolke i `.env`.
- **Alternativer**: JWT (se ovenfor), `express-mysql-session` (overlever genstart, men er en afhængighed
  mere).

## R8. Ingen import af historiske data *(gruppen, ændret 2026-12-07 efter analyze)*

- **Beslutning**: Løberens nuværende Google Sheet importeres ikke. Det er eksporteret som Excel-fil og
  ligger i `Metoder/Vareudveksling.xlsx` som forlæg for felter og arbejdsgang. Systemet starter tomt
  bortset fra de 7 butikker i `db/schema.sql`.
- **Begrundelse**: Arket fulgte uskrevne regler (fx kunne flere butikker svare ja, og den første sendte
  varen), og fanerne er ikke ens (kolonner i forskellig rækkefølge og med forskellige navne, datoer både
  som Excel-datoer og tekst). Data passer derfor ikke til det nye systems regler. Uden import falder
  `exceljs`, tabellen `import_koersel` og flaget `historisk` væk.
- **Persondata i regnearket**: Repoet må ikke indeholde rigtige kunders persondata. Gruppen tjekker, at
  `Metoder/Vareudveksling.xlsx` ikke indeholder kundenavne eller telefonnumre.
- **Alternativer**: Import ved første opstart (den tidligere plan, US15), Google Sheets API (kræver
  servicekonto og nøgle).

## R9. Tidsstyrede job: node-cron i backend *(planen)*

- **Beslutning**: `node-cron` i backend kører to jobs **én gang i døgnet** (kl. 02:00, kan ændres med
  `JOB_CRON` i `.env`) og **én gang ved opstart**:
  1. `udloebService.koer(nu)`: varer med `status='aaben'`, der er ældre end 5 dage, bliver `udloebet`.
     Derefter tjekkes kunde-SMS'er efter FR-020 til FR-023.
  2. `anonymiseringService.koer(nu)`: kundesedler, der blev afsluttet for mere end 30 dage siden,
     anonymiseres (FR-032).
- **Begrundelse for node-cron frem for MySQL EVENT**: Når en vare udløber, skal kunden måske have en SMS.
  Det kræver et HTTP-kald til sms-simulatoren, og det kan et MySQL EVENT ikke foretage. Reglerne ligger
  desuden i business-laget sammen med resten af logikken og kan testes med Jest. Et EVENT ville lægge
  forretningslogik i datalaget.
- **Dagligt er nok**: Fristen er 5 kalenderdøgn, så en vare udløber højst ét døgn for sent. Kørslen ved
  opstart dækker over perioder, hvor systemet har været slukket. Begge services tager `nu` som
  parameter, så tests kan "spole tiden frem" (US11, US16).
- **Alternativer**: MySQL `EVENT` (se ovenfor), `setInterval` (ingen klokkeslætsstyring), en separat
  worker-container (overkill).

## R10. SMS via sms-simulator *(gruppen + planen)*

- **Beslutning**: En egen container `sms-simulator` (Node/Express, port 4000):
  - `POST /api/sms` med JSON `{ til, afsender, tekst }` og header `X-Api-Key`. Svarer `201 { id }`.
  - `GET /` er en simpel "telefon-indbakke" i iPhone Beskeder-stil: en liste over telefonnumre, og når
    man klikker på et nummer, vises boblerne i en samtale.
  - Beskeder gemmes i hukommelsen (simulator).
  - Kontrakten står i [contracts/sms-simulator.md](./contracts/sms-simulator.md).
- Backend sender via `persistence/smsGateway.js` med `SMS_API_URL` og `SMS_API_KEY` fra `.env`
  (constitution 3.5). Fejl (timeout eller ikke-2xx) gemmes på `sms_besked.fejl`, og medarbejderen kan
  prøve igen (edge case).
- **Tekster på dansk** *(gruppen)*, skabeloner i `business/smsTekster.js`:
  - Afhentning (ændret 2026-12-08): "Hej {navn}.\nSå er {varer} kommet hjem til dig. Klar til
    afhentning her i butikken. God dag.\nMvh Løberen {butik}". {varer} er varenavnene som "A, B og C".
  - Ikke tilgængelig: "Hej {navn}. Vi kunne desværre ikke skaffe: {varer}. Venlig hilsen Løberen
    {butik}"
  - Afslag: "Hej {navn}. Vi kunne desværre ikke skaffe de varer, du har bestilt. Venlig hilsen
    Løberen {butik}"
- **Alternativer**: Kun konsol-log (opfylder ikke 3.5).

## R11. Notifikationer: polling *(planen)*

- **Beslutning**: Frontend kalder `GET /api/notifikationer?ulaest=true` hvert 20. sekund og viser et
  badge med antal ulæste.
- **Begrundelse**: SC-003/SC-004 kræver synlighed inden for 1 minut. Polling kan bygges i ren JS uden
  ekstra biblioteker.
- **Alternativer**: Server-Sent Events / WebSockets (hurtigere, men mere kompleksitet end behovet).

## R12. Test: Jest + Supertest mod MySQL i Docker *(planen, gruppen: Docker)*

- **Beslutning**:
  - **Jest** som testrunner og **Supertest** til at kalde Express-API'et i tests.
  - **Unit-tests** (`backend/tests/unit/`): business-laget med falske repositories. Kører på sekunder.
  - **Integrationstests** (`backend/tests/integration/`): rigtig MySQL i en separat
    `db-test`-service (`docker compose --profile test`). Hver test nulstiller databasen og indlæser de
    **forudindlæste testdata** (`db/seeds/test/*.sql`), som den pågældende user story har brug for.
  - **Kontrakttests**: `express-openapi-validator` får testene til at fejle, hvis et svar ikke passer
    til `openapi.yaml`.
- **Hvad "forudindlæste testdata" betyder** (spec: uafhængige tests): små SQL-filer, der lægger
  databasen i den tilstand, en story forudsætter. Fx indeholder `us05_aaben_forespoergsel.sql` en
  kundeseddel med to åbne varer, så US5 kan testes uden først at køre US2's oprettelsesflow.
- **Begrundelse for Jest**: Det mest udbredte testværktøj til Node, med mange eksempler, og mocks er
  indbygget. Supertest kan kalde Express-appen direkte uden at starte en server.
- **Alternativer**: Vitest (hurtigere, men mest kendt fra frontend/Vite), Mocha + Chai (flere
  biblioteker at sætte sammen), `node:test` (få eksempler).

## R13. Navngivningskonventioner *(planen, constitution 4)*

- **Domæneord på dansk** uden æøå i kode: `kundeseddel`, `varelinje`, `svar`, `notifikation`,
  `sms_besked`, `butik`. (æ → ae, ø → oe, å → aa.)
- **Database**: tabeller og kolonner i `snake_case`, ental (`varelinje`, `afsender_butik_id`).
- **JSON/JS**: `camelCase` (`afsenderButikId`). Repositories mapper mellem de to.
- **URL'er**: `/api/` + substantiver i flertal med kebab-case (`/api/kundesedler/{id}/sms-udkast`).
- **Filer**: `<domæne><Lag>.js`, fx `kundeseddelController.js`, `kundeseddelService.js`,
  `kundeseddelRepository.js`.
- **Statusværdier**: `aaben`, `afventer_modtagelse`, `modtaget`, `ikke_tilgaengelig`, `udloebet`.

## R14. Docker og miljøvariabler *(constitution 3.4)*

- **Beslutning**: `docker-compose.yml` med `db` (mysql:8.0 og et named volume), `backend` (3000),
  `frontend` (8080) og `sms-simulator` (4000), plus `db-test` under profilen `test`. Backend venter på
  `db` via et `healthcheck` (`depends_on: condition: service_healthy`). Alle hemmeligheder ligger i
  `.env`. Repoet har kun `.env.example`, og `.env` står i `.gitignore`.
- **Variabler**: `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `DB_HOST`, `TEST_DB_HOST` (= `db-test`, bruges kun af integrationstests),
  `SESSION_SECRET`, `SMS_API_URL`, `SMS_API_KEY`, `JOB_CRON`, `TZ=Europe/Copenhagen`.
