---

description: "Opgaveliste til implementering af vareforespørgsel mellem butikker"
---

# Tasks: Vareforespørgsel mellem butikker

**Input**: Designdokumenter fra `specs/001-vareforespoergsel-mellem-butikker/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Gruppen har valgt **én testopgave pr. user story**, som skrives lige efter, at storyen er
implementeret. Rører storyen databasen, er det en integrationstest (Jest + Supertest mod `db-test`) med
en seedfil i `db/seeds/test/`. Ellers er det en unit-test af business-laget (research R12).

**Organisering**:
- **Fase 1–2** bygger hele fundamentet samlet: Docker, database, alle repositories, API-skelet med
  Swagger og validator, sms-simulator, frontend-server og testopsætning.
- **Fase 3 og frem** er én fase pr. user story i prioriteret rækkefølge. Hver story bestemmer
  især, hvad brugeren kan i frontenden. Backend (business + presentation) bygges, så den understøtter det.
- Gruppen arbejder parallelt på hver sin user story (se *Parallelle muligheder*). Opgaverne inden for
  én story laves i rækkefølge, så der bruges ingen `[P]`-markering.
- Ansvarsfordelingen (navne) står i [plan.md](./plan.md#ansvarsfordeling), ikke her.

## Format: `[ID] [Story] Beskrivelse`

- **[Story]**: Hvilken user story opgaven hører til (US1, US2, …). Setup, fundament og afslutning har
  ingen story-label.
- Hver opgave nævner den fil, der skal laves eller ændres, og det krav (FR/acceptkriterium/research),
  den opfylder.
- Feltregler henviser til `data-model.md` som `Tabel.kolonne` og gentages ikke her.

## Lag (constitution 3.1 og 4)

| Lag | Mapper |
|---|---|
| Præsentationslag (frontend) | `frontend/` |
| Logiklag (backend) | `backend/src/presentation/` → `backend/src/business/` → `backend/src/persistence/`, `backend/src/jobs/` |
| Datalag | `db/` (MySQL) |
| Ekstern tjeneste | `sms-simulator/` |

En fil må kun importere fra sit eget lag eller laget under (research R2).

---

## Fase 1: Setup (projektets rammer)

**Formål**: Mapper, pakker og containere, så `docker compose up` kan starte alle fire services.

- [ ] T001 Opret mappestrukturen fra plan.md (*Source Code*): `db/import/`, `db/seeds/test/`, `backend/src/{presentation,business,persistence,jobs}/`, `backend/tests/{unit,integration,hjaelpere}/`, `frontend/public/{css,js}/`, `sms-simulator/public/`
- [ ] T002 Udvid `.gitignore` i roden med `.env`, `node_modules/` og `.DS_Store` (constitution 3.4)
- [ ] T003 Opret `.env.example` med alle variabler fra research R14 (`MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE=loeberen`, `MYSQL_USER`, `MYSQL_PASSWORD`, `DB_HOST`, `TEST_DB_HOST=db-test`, `SESSION_SECRET`, `SMS_API_URL`, `SMS_API_KEY`, `JOB_CRON=0 2 * * *`, `TZ=Europe/Copenhagen`, `SMS_FEJL_RATE`) uden rigtige hemmeligheder (constitution 3.4)
- [ ] T004 Opret `backend/package.json` med afhængighederne fra plan.md (`express`, `mysql2`, `express-session`, `swagger-ui-express`, `express-openapi-validator`, `yaml`, `node-cron`, `exceljs`) og dev-afhængighederne `jest` og `supertest`. Scripts: `start`, `test`, `test:unit`, `test:integration`
- [ ] T005 Opret `frontend/package.json` med `express` og `http-proxy-middleware` og scriptet `start`
- [ ] T006 Opret `sms-simulator/package.json` med `express` og scriptet `start`
- [ ] T007 Opret `backend/Dockerfile` (node:20-alpine, `npm ci`, port 3000, `npm start`)
- [ ] T008 Opret `frontend/Dockerfile` (node:20-alpine, port 8080)
- [ ] T009 Opret `sms-simulator/Dockerfile` (node:20-alpine, port 4000)
- [ ] T010 Opret `docker-compose.yml` med `db` (mysql:8.0, named volume, `db/schema.sql` monteret i `/docker-entrypoint-initdb.d`, healthcheck), `backend` (`depends_on: db: condition: service_healthy`, `db/import/Vareudveksling.xlsx` og `db/seeds/test/` monteret read-only), `frontend`, `sms-simulator` og `db-test` under profilen `test` (mysql:8.0 uden volume, samme `db/schema.sql` i `/docker-entrypoint-initdb.d`, så den altid starter tom med tabeller og de 7 butikker). Alle variabler kommer fra `.env` (research R14, constitution 3.4)

---

## Fase 2: Fundament (skal være færdigt, før stories startes)

**Formål**: Hele backend-, database- og sms-fundamentet, så hver story kun skal tilføje
forretningsregler, endpoints og frontend.

**⚠️ VIGTIGT**: Ingen story-opgaver, før denne fase er færdig.

### Datalag

- [ ] T011 Opret `db/schema.sql` med alle tabeller, ENUMs, fremmednøgler, `UNIQUE (varelinje_id, butik_id)` og indekser præcis som i data-model.md (`butik`, `kundeseddel`, `varelinje`, `svar`, `notifikation`, `sms_besked`, `import_koersel`). Felterne med særlige regler er data-model.md `varelinje.status` (ENUM, standard `aaben`), `varelinje.kundeseddel_id`, `svar.varelinje_id`, `notifikation.butik_id`, `notifikation.kundeseddel_id`, `notifikation.varelinje_id`, `notifikation.laest` (standard 0), `sms_besked.kundeseddel_id` og `import_koersel.tidspunkt`, `import_koersel.antal_raekker`, `import_koersel.filer`. Seed de 7 butikker med data-model.md `butik.kode`, `butik.navn` og `butik.sorteringsorden` (FR-001)

### Persistence (repositories, rå SQL med `?`-parametre, snake_case ↔ camelCase, research R4 og R13)

- [ ] T012 Opret `backend/src/persistence/db.js` med `mysql2/promise`-pool ud fra `.env` og en hjælpefunktion `medTransaktion(fn)`
- [ ] T013 Opret `backend/src/persistence/butikRepository.js`: `hentAlle()` sorteret efter `sorteringsorden`, `hentVedKode(kode)`, `hentVedId(id)`
- [ ] T014 Opret `backend/src/persistence/kundeseddelRepository.js`: `opret(conn, data)`, `hentVedId(id)` med varelinjer, `hentForButik(butikId)`, `saetAfsluttet(id, tid)`, `hentTilAnonymisering(graense)`, `anonymiser(conn, id, tid)`
- [ ] T015 Opret `backend/src/persistence/varelinjeRepository.js`: `opret(conn, data)`, `hentVedId(id)`, `hentForKundeseddel(id)`, `saetStatusHvisAaben(conn, id, nyStatus, afsenderButikId, tid)` som den betingede opdatering fra research R5 (returnerer antal påvirkede rækker), `saetStatus(conn, id, fraStatus, tilStatus, tid)`, `hentAabneMedFristFoer(nu)` (kun `historisk = 0`), `hentForespoergslerTilButik(butikId)`
- [ ] T016 Opret `backend/src/persistence/svarRepository.js`: `opret(conn, data)`, `hentForVarelinje(id)`, `taelNej(conn, varelinjeId)`
- [ ] T017 Opret `backend/src/persistence/notifikationRepository.js`: `opret(conn, data)`, `opretForMange(conn, liste)`, `hentForButik(butikId, kunUlaeste)`, `markerLaest(id, butikId)`
- [ ] T018 Opret `backend/src/persistence/smsBeskedRepository.js`: `opret(conn, data)`, `hentForKundeseddel(id)`, `hentVedId(id)`, `markerSendt(id, tid)`, `markerFejl(id, fejl)`
- [ ] T019 Opret `backend/src/persistence/importKoerselRepository.js`: `findes()`, `registrer(conn, data)`
- [ ] T020 Opret `backend/src/persistence/smsGateway.js`: `send({ til, tekst })` kalder `POST ${SMS_API_URL}/api/sms` med `X-Api-Key: SMS_API_KEY` og afsender `Loeberen`. Timeout eller ikke-2xx kaster en fejl med dansk besked (contracts/sms-simulator.md, constitution 3.5)

### Ekstern tjeneste: sms-simulator

- [ ] T021 Opret `sms-simulator/server.js`: `POST /api/sms` med validering af `til`, `afsender` og `tekst`, tjek af `X-Api-Key`, svar 201/400/401, `SMS_FEJL_RATE` → 503, `GET /api/sms` (nyeste først) og statisk servering af `public/`. Beskeder gemmes i hukommelsen (contracts/sms-simulator.md)
- [ ] T022 Opret `sms-simulator/public/index.html`: telefon-indbakke i iPhone Beskeder-stil med en liste over numre, en samtalevisning med bobler og tidspunkter og automatisk opdatering hvert 5. sekund (contracts/sms-simulator.md, research R10)

### Logiklag: fælles backend

- [ ] T023 Kopiér `specs/001-vareforespoergsel-mellem-butikker/contracts/openapi.yaml` til `backend/openapi.yaml` (contract-first, research R6)
- [ ] T024 Opret `backend/src/business/fejl.js` med fejlklasserne `ValideringsFejl` (400, med liste over manglende felter), `IkkeLoggetPaaFejl` (401), `IngenAdgangFejl` (403), `IkkeFundetFejl` (404) og `KonfliktFejl` (409). Alle har en dansk besked
- [ ] T025 Opret `backend/src/presentation/middleware/adgang.js` med `kraeverLogin`, `kraeverButik` og `kraeverLedelse`, der læser `req.session.bruger` (FR-003, research R7)
- [ ] T026 Opret `backend/src/presentation/routes.js`: central router under `/api` med `GET /health`. Butiksstier (`/kundesedler`, `/forespoergsler`, `/varelinjer`, `/notifikationer`, `/sms`) beskyttes med `kraeverButik` og `/noegletal` med `kraeverLedelse`. Hver story registrerer sin controller her
- [ ] T027 Opret `backend/src/app.js`: `express.json()`, `express-session` (httpOnly, `SameSite=Lax`, `SESSION_SECRET`), Swagger UI på `/api/docs`, `express-openapi-validator` med `backend/openapi.yaml` (requests og responses), `routes.js` og en fejlhandler, der oversætter fejlklasserne fra T024 til `{ fejl, felter? }` JSON (constitution 3.3, research R6 og R7)
- [ ] T028 Opret `backend/src/server.js`, der starter `app.js` på port 3000. Import (US15) og jobs (US11, US16) kobles på senere i samme fil

### Præsentationslag: fælles frontend

- [ ] T029 Opret `frontend/server.js`: serverer `public/` statisk, sender `/api/*` videre til backend med `http-proxy-middleware` og omdirigerer `/` til `login.html` (research R3)
- [ ] T030 Opret `frontend/public/js/api.js`: fetch-wrapper med `credentials: 'same-origin'` og JSON. Ved 401 sendes brugeren til `login.html`, og ved 400/403/409 kastes en fejl med den danske besked og felterne fra backend
- [ ] T031 Opret `frontend/public/css/styles.css`: fælles layout, knapper, formularer, fejlbokse, notifikationsbadge og en farve pr. status (`aaben`, `afventer_modtagelse`, `modtaget`, `ikke_tilgaengelig`, `udloebet`). Siden skal virke på en butikscomputer og en tablet

### Testopsætning

- [ ] T032 Opret `backend/jest.config.js` med projekterne `unit` (`tests/unit`) og `integration` (`tests/integration`, kører i serie). Integrationstestene sætter `DB_HOST` til `TEST_DB_HOST`, før `persistence/db.js` indlæses, så de aldrig rører den rigtige database
- [ ] T033 Opret `backend/tests/hjaelpere/testDb.js`: stopper med en fejl, hvis `DB_HOST` ikke er `TEST_DB_HOST`. `nulstil()` tømmer alle tabeller undtagen `butik` i `db-test`, og `indlaesSeed(filnavn)` kører en fil fra `db/seeds/test/` (research R12)
- [ ] T034 Opret `backend/tests/hjaelpere/logPaa.js`: `logPaaSom(rolleKode, navn)` returnerer en Supertest-agent med en session-cookie

**Checkpoint (M0)**: `docker compose up` starter alle fire containere, `/api/health` svarer, `/api/docs`
viser kontrakten, og `http://localhost:4000` viser en tom indbakke.

---

## Fase 3: User Story 1 – Log på som butik (P1, 2 SP) 🎯 MVP

**Mål**: En medarbejder vælger sin butik, skriver navn og password og kommer ind på butikssiden.

**Uafhængig test**: Log på som Roskilde. Login med tomme felter afvises, og butikken kan ikke åbne
nøgletal (US1 accept 1–3).

- [ ] T035 [US1] Opret `backend/src/business/authService.js`: `logPaa({ rolle, navn, password })` afviser tom rolle, tomt navn eller tomt password med `ValideringsFejl`, slår butik op via `butikRepository.hentVedKode` eller accepterer `ledelse` og returnerer `{ rolle, butikId, butikNavn, navn }`. Password gemmes ikke (FR-001, FR-003, research R7)
- [ ] T036 [US1] Opret `backend/src/presentation/authController.js` med `POST /auth/login` (gemmer i `req.session.bruger`), `POST /auth/logout` (sletter sessionen) og `GET /auth/mig`, og registrér dem i `routes.js` (FR-001)
- [ ] T037 [US1] Opret `backend/src/presentation/butikController.js` med `GET /butikker` (bruges af login-siden), og registrér den i `routes.js`
- [ ] T038 [US1] Opret `frontend/public/login.html`: rollevælger med de 7 butikker og Ledelse, felterne navn og password, en log-på-knap og en fejlboks (FR-001)
- [ ] T039 [US1] Opret `frontend/public/js/login.js`: henter `/api/butikker` til rollevælgeren, viser en dansk fejl ved tomme felter, kalder `POST /api/auth/login` og sender butikker til `butik.html` og ledelsen til `ledelse.html` (US1 accept 1–2)
- [ ] T040 [US1] Opret `frontend/public/butik.html` med en topbjælke (butikkens navn, medarbejderens navn, log ud) og tomme sektioner til *Ny kundeseddel*, *Mine kundesedler* og *Indgående forespørgsler*
- [ ] T041 [US1] Opret `frontend/public/js/butik.js`: kalder `GET /api/auth/mig` ved indlæsning, sender ikke-butikker tilbage til login, viser navnene i topbjælken og logger ud (FR-003)
- [ ] T042 [US1] Test: opret `backend/tests/integration/us01_login.test.js` (ingen seed). Dækker login som Roskilde, afvisning ved tom rolle/navn/password og `403` på `GET /api/noegletal` for en butik (US1 accept 1–3)

**Checkpoint**: Quickstart trin 1 virker.

---

## Fase 4: User Story 2 – Opret kundeseddel og send forespørgsel (P1, 5 SP)

**Mål**: Medarbejderen opretter en kundeseddel med kunde og én vare, og de 6 andre butikker får en
notifikation.

**Uafhængig test**: Opret en kundeseddel som Roskilde. Den gemmes med butik, initialer og tidspunkt, og
6 notifikationer oprettes (US2 accept 1–4).

- [ ] T043 [US2] Opret `backend/src/business/varelinjeValidering.js` med `validerKundeseddel(data)`, der samler alle manglende felter i én `ValideringsFejl` med danske beskeder. Fælles regler for data-model.md `kundeseddel.initialer`, `kundeseddel.kunde_navn`, `kundeseddel.kunde_telefon` (dansk nummer) og `varelinje.kategori`, `varelinje.varenummer`, `varelinje.varenavn`, `varelinje.antal` (standard 1) og `varelinje.bemaerkning` (FR-005, FR-007, FR-010a, FR-011)
- [ ] T044 [US2] Opret `backend/src/business/kundeseddelService.js` med `opret(bruger, data, nu)`: validerer, tager data-model.md `kundeseddel.oprettende_butik_id` fra sessionen, sætter `kundeseddel.oprettet = nu` og `kundeseddel.frist` og indsætter kundeseddel og varelinjer (data-model.md `varelinje.kundeseddel_id`, `varelinje.status` = `aaben`) i én transaktion. Opretter samtidig en notifikation til hver af de 6 andre butikker med data-model.md `notifikation.type` = `ny_forespoergsel`, `notifikation.butik_id`, `notifikation.kundeseddel_id`, `notifikation.tekst` og `notifikation.oprettet`. Tilføj `hent(bruger, id)`, som kun må returnere egen butiks kundesedler (FR-004, FR-012, FR-029)
- [ ] T045 [US2] Opret `backend/src/presentation/kundeseddelController.js` med `POST /kundesedler` og `GET /kundesedler/{id}`, og registrér dem i `routes.js` (contracts/openapi.yaml)
- [ ] T046 [US2] Udfyld sektionen *Ny kundeseddel* i `frontend/public/butik.html`: initialer, kundens navn og telefon og én vare med kategori, varenummer, varenavn, antal (forudfyldt med 1) og bemærkning, en gem-knap og en fejlboks (FR-004)
- [ ] T047 [US2] Udvid `frontend/public/js/butik.js`: sender formularen til `POST /api/kundesedler`, markerer de manglende felter ved 400 og viser en kvittering med butik, initialer og tidspunkt ved succes (US2 accept 3–4, SC-001)
- [ ] T048 [US2] Test: opret `backend/tests/integration/us02_opret_kundeseddel.test.js` (ingen seed, kun de 7 butikker fra `schema.sql`). Dækker gemt kundeseddel + 6 notifikationer, antal = 1 som standard, afvisning ved manglende varenummer/varenavn/kategori/initialer/kundeoplysninger og visning af butik, initialer og tidspunkt (US2 accept 1–4, SC-006)

**Checkpoint**: Quickstart trin 3 virker (afvisning uden varenummer).

---

## Fase 5: User Story 3 – Felter der passer til varens kategori (P1, 3 SP)

**Mål**: Formularen viser kun de felter, der passer til kategorien, og backend afviser forkerte
kombinationer.

**Uafhængig test**: Unit-test af valideringsreglerne for hver kategori (US3 accept 1–5).

- [ ] T049 [US3] Udvid `backend/src/business/varelinjeValidering.js` med kategoriregler for data-model.md `varelinje.stoerrelse`, `varelinje.koen`, `varelinje.farve` og `varelinje.note` (løbetøj, løbesko, tilbehør). Eksportér listerne `STOERRELSER_LOEBETOEJ` og `STOERRELSER_LOEBESKO` (FR-008, FR-009, FR-010, FR-010b)
- [ ] T050 [US3] Opret `frontend/public/js/kategoriFelter.js`: `visFelter(kategori, container)` viser kun felterne for den valgte kategori med de samme størrelseslister som backend, skjuler alt andet, indtil en kategori er valgt, og nulstiller størrelse, køn, farve og note ved skift af kategori (FR-006, FR-010c, edge case om skift af kategori)
- [ ] T051 [US3] Brug `kategoriFelter.js` i vareformularen i `frontend/public/butik.html` og `frontend/public/js/butik.js`, så kategorien vælges først, og de rigtige felter dukker op (US3 accept 1–5, quickstart trin 2)
- [ ] T052 [US3] Test: opret `backend/tests/unit/us03_kategoriFelter.test.js`. Dækker gyldige og ugyldige størrelser for løbetøj og løbesko, påkrævet køn, tilbehør uden størrelse/køn/farve og afvisning af en størrelse, der ikke passer til kategorien (US3 accept 1–5)

**Checkpoint**: Quickstart trin 2 virker.

---

## Fase 6: User Story 5 – Besvar en forespørgsel (P1, 3 SP)

**Mål**: Andre butikker ser indgående forespørgsler og svarer ja/nej pr. vare. Det første ja vinder.

**Uafhængig test**: Med seed `us05` svarer Aarhus ja og nej, og Vejle kan ikke længere svare ja
(US5 accept 1–5 + edge case om samtidige ja).

- [ ] T053 [US5] Opret `backend/src/business/svarService.js` med `svar(bruger, varelinjeId, { svar, kommentar }, nu)`: afviser egen butik (403) og varer med en anden status end `aaben` (409 med "allerede løst" eller "udløbet"), gemmer data-model.md `svar.varelinje_id`, `svar.svar`, `svar.kommentar`, `svar.butik_id` og `svar.tidspunkt`. Svarer samme butik igen på samme vare (`ER_DUP_ENTRY` på UNIQUE), svares 409 "Din butik har allerede svaret på denne vare". Et ja kører `saetStatusHvisAaben` i samme transaktion (research R5). Giver det 0 rækker, svares 409. Ved succes sættes data-model.md `varelinje.status` = `afventer_modtagelse`, `varelinje.afsender_butik_id` og `varelinje.status_aendret` = nu, og der oprettes en `status_aendret`-notifikation til den oprettende butik med data-model.md `notifikation.varelinje_id` (FR-013, FR-014, FR-017, FR-029, edge case om samtidige ja)
- [ ] T054 [US5] Opret `backend/src/business/forespoergselService.js` med `hentTilButik(bruger)`: kundesedler fra andre butikker (ikke historiske) med varer, status, egen butiks svar, og hvilken butik der svarede ja. Kundens navn og telefon er ikke med (FR-014)
- [ ] T055 [US5] Opret `backend/src/presentation/forespoergselController.js` med `GET /forespoergsler`, og registrér den i `routes.js`
- [ ] T056 [US5] Opret `backend/src/presentation/varelinjeController.js` med `POST /varelinjer/{id}/svar`, og registrér den i `routes.js`
- [ ] T057 [US5] Udfyld sektionen *Indgående forespørgsler* i `frontend/public/butik.html` og `frontend/public/js/butik.js`: en liste pr. kundeseddel med varer, ja/nej-knapper og et valgfrit kommentarfelt. Løste varer viser "Løst af {butik}" uden ja-knap. Listen opdateres hvert 20. sekund (research R11, SC-002, SC-003, SC-004)
- [ ] T058 [US5] Test: opret `db/seeds/test/us05_aaben_forespoergsel.sql` (Roskilde-kundeseddel med 2 åbne varer) og `backend/tests/integration/us05_besvar.test.js`. Dækker ja med kommentar, ja til A og nej til B, afvist ja på løst vare (409), svar uden kommentar, synligt hvem der svarede, og at to samtidige ja (`Promise.all`) kun giver ét accepteret (US5 accept 1–5, edge case)

**Checkpoint (M1)**: Quickstart trin 1–5 virker, og testene for US1, US2, US3 og US5 er grønne.

---

## Fase 7: User Story 4 – Flere varer på samme kundeseddel (P2, 2 SP)

**Mål**: En kunde kan bestille flere varer på én kundeseddel. Hver vare har sin egen status.

**Uafhængig test**: Opret en kundeseddel med 2 varer. En kundeseddel uden varer afvises
(US4 accept 1–2).

- [ ] T059 [US4] Udvid `backend/src/business/varelinjeValidering.js` med reglen "mindst én varelinje" og en dansk fejlbesked, der angiver hvilken vare (nr.) der mangler hvad (FR-004, FR-011, edge case om kundeseddel uden varer)
- [ ] T060 [US4] Udvid `frontend/public/butik.html` og `frontend/public/js/butik.js` med knapperne "Tilføj vare" og "Fjern vare". Hver vare har sin egen kategori og sine egne felter via `kategoriFelter.js`, og gem er deaktiveret, når der ingen varer er (US4 accept 1–2)
- [ ] T061 [US4] Test: opret `backend/tests/integration/us04_flere_varer.test.js` (ingen seed). Dækker 2 varer gemt med hver deres status `aaben` og afvisning af 0 varer (US4 accept 1–2)

---

## Fase 8: User Story 6 – Varen eller forespørgslen er afgjort (P2, 2 SP)

**Mål**: 6 × nej gør straks varen ikke tilgængelig, og forespørgslen lukkes, når alle varer er afgjort.

**Uafhængig test**: Med seed `us06` giver det sjette nej `ikke_tilgaengelig`. To ja til to varer
afslutter forespørgslen (US6 accept 1–2).

- [ ] T062 [US6] Udvid `backend/src/business/svarService.js`: efter et nej tælles nej-svar med `svarRepository.taelNej`. Når tallet er 6, sættes data-model.md `varelinje.status` fra `aaben` til `ikke_tilgaengelig` og `varelinje.status_aendret` = nu i samme transaktion, og der oprettes en `status_aendret`-notifikation (FR-015, FR-017, edge case om 6 × nej)
- [ ] T063 [US6] Udvid `backend/src/business/forespoergselService.js` med den afledte status `afsluttet`, når ingen varer er `aaben` (data-model.md *Afledte værdier*, FR-016)
- [ ] T064 [US6] Udvid `frontend/public/js/butik.js`: afsluttede forespørgsler vises nedtonet under "Afsluttet" uden svarknapper, og varer markeret "ikke tilgængelig" har deres statusfarve (FR-016)
- [ ] T065 [US6] Test: opret `db/seeds/test/us06_fem_nej.sql` (én vare med 5 nej og en kundeseddel med to åbne varer) og `backend/tests/integration/us06_afgjort.test.js` (US6 accept 1–2)

---

## Fase 9: User Story 7 – Følg status på mine forespørgsler (P2, 3 SP)

**Mål**: Den oprettende butik ser status pr. vare og får notifikationer ved statusskift.

**Uafhængig test**: Med seed `us07` viser `GET /api/kundesedler` den rigtige status for hver vare, og
notifikationerne er der (US7 accept 1–3).

- [ ] T066 [US7] Opret `backend/src/business/notifikationService.js` med `hent(bruger, kunUlaeste)` og `markerLaest(bruger, id)`, der sætter data-model.md `notifikation.laest` (kun egne, ellers 404) (FR-012, FR-017)
- [ ] T067 [US7] Opret `backend/src/presentation/notifikationController.js` med `GET /notifikationer?ulaest=` og `POST /notifikationer/{id}/laest`, og registrér den i `routes.js`
- [ ] T068 [US7] Udvid `backend/src/business/kundeseddelService.js` med `hentEgne(bruger)`: egne kundesedler (nyeste først) med status for hver vare, afsenderbutik, svar og sendte SMS'er (FR-018, FR-029)
- [ ] T069 [US7] Udvid `backend/src/presentation/kundeseddelController.js` med `GET /kundesedler`
- [ ] T070 [US7] Udfyld sektionen *Mine kundesedler* i `frontend/public/butik.html`, og tilføj et notifikationsikon med en ulæst-tæller i topbjælken
- [ ] T071 [US7] Udvid `frontend/public/js/butik.js`: viser egne kundesedler med en dansk statustekst og farve pr. vare ("Åben", "Afventer modtagelse fra {butik}", "Modtaget", "Ikke tilgængelig", "Udløbet"), poller `/api/notifikationer?ulaest=true` og `/api/kundesedler` hvert 20. sekund, og en notifikation markeres som læst ved klik (FR-017, FR-018, research R11)
- [ ] T072 [US7] Test: opret `db/seeds/test/us07_status_blandet.sql` (varer i alle 5 statusser og tilhørende notifikationer) og `backend/tests/integration/us07_status.test.js` (US7 accept 1–3)

---

## Fase 10: User Story 8 – Markér en vare som modtaget (P2, 1 SP)

**Mål**: Den oprettende butik markerer en vare, der afventer modtagelse, som modtaget.

**Uafhængig test**: Med seed `us08` lykkes det fra `afventer_modtagelse` og giver 409 fra andre
statusser (US8 accept 1–2).

- [ ] T073 [US8] Opret `backend/src/business/statusService.js` med `markerModtaget(bruger, varelinjeId, nu)`: kun egen butiks kundeseddel (403), kun fra `afventer_modtagelse` til `modtaget` (ellers 409), sætter data-model.md `varelinje.status_aendret` og opretter ingen notifikation (data-model.md *Tilstandsdiagram*, FR-019)
- [ ] T074 [US8] Udvid `backend/src/presentation/varelinjeController.js` med `POST /varelinjer/{id}/modtaget`
- [ ] T075 [US8] Udvid `frontend/public/js/butik.js` med knappen "Markér modtaget", som kun vises på varer med status "Afventer modtagelse" (FR-019)
- [ ] T076 [US8] Test: opret `db/seeds/test/us08_afventer_modtagelse.sql` og `backend/tests/integration/us08_modtaget.test.js` (US8 accept 1–2)

---

## Fase 11: User Story 9 – Kunden får besked om afhentning (P2, 5 SP)

**Mål**: Når alle varer er afgjort, og mindst én er modtaget, spørges medarbejderen, og kunden får en
dansk afhentnings-SMS.

**Uafhængig test**: Med seed `us09` (to modtagne varer) sendes standard-SMS'en eller en redigeret SMS,
og tidspunktet gemmes (US9 accept 1–4).

- [ ] T077 [US9] Opret `backend/src/business/smsTekster.js` med de tre danske skabeloner `afhentning`, `ikkeTilgaengelig` og `afslag` fra research R10. Afhentning nævner butik og modtagne varer (FR-024)
- [ ] T078 [US9] Opret `backend/src/business/smsService.js` med `erKlarTilAfhentningsSms(kundeseddel)` (alle varer afgjort, mindst én `modtaget`, ingen sendt afhentnings-SMS), `lavUdkast(bruger, id)`, `sendAfhentning(bruger, id, { tekst })`, `gensend(bruger, smsId)` og `afslutHvisFaerdig(kundeseddelId, nu)`. Gemmer data-model.md `sms_besked.kundeseddel_id`, `sms_besked.type`, `sms_besked.oprettet`, `sms_besked.modtager`, `sms_besked.tekst`, `sms_besked.sendt` og `sms_besked.fejl`, sender via `smsGateway` og sætter data-model.md `kundeseddel.afsluttet`, når de nødvendige SMS'er er sendt. En fejl ændrer ikke varernes status (FR-020, FR-021, FR-024, FR-029, edge case om SMS-fejl)
- [ ] T079 [US9] Opret `backend/src/presentation/smsController.js` med `GET /kundesedler/{id}/sms-udkast`, `POST /kundesedler/{id}/sms` og `POST /sms/{id}/gensend`, og registrér den i `routes.js`
- [ ] T080 [US9] Tilføj en SMS-dialog i `frontend/public/butik.html`: "Send standardbesked til kunden?" med Ja/Nej. Ved Nej vises udkastet i et redigerbart tekstfelt med en send-knap, og ved fejl vises "SMS'en blev ikke sendt" med "Prøv igen" (FR-021)
- [ ] T081 [US9] Udvid `frontend/public/js/butik.js`: åbner dialogen, når en kundeseddel er klar (efter "Markér modtaget" eller ved polling), og viser tidspunkt for sendte SMS'er på kundesedlen (US9 accept 1–4)
- [ ] T082 [US9] Test: opret `db/seeds/test/us09_alle_modtaget.sql` og `backend/tests/integration/us09_afhentning.test.js` med `smsGateway` mocket (`jest.mock`). Dækker standard-SMS, redigeret SMS, ingen SMS mens en vare er åben, gemt tidspunkt og at en fejl kan gensendes (US9 accept 1–4)

**Checkpoint**: Quickstart trin 6–7 virker, og SMS'en ses i indbakken på `http://localhost:4000`.

---

## Fase 12: User Story 10 – Besked om varer, der ikke kan skaffes (P2, 3 SP)

**Mål**: Kunden får automatisk at vide, hvilke varer der ikke kunne skaffes.

**Uafhængig test**: Med seed `us10` sendes afhentnings-SMS + ikke-tilgængelig-SMS ved delvis levering
og kun afslags-SMS, når ingen varer kom (US10 accept 1–2).

- [ ] T083 [US10] Udvid `backend/src/business/smsService.js`: efter en sendt afhentnings-SMS sendes en `ikke_tilgaengelig`-SMS automatisk, hvis nogle varer er `ikke_tilgaengelig` eller `udloebet`. Tilføj `vurderAutomatiskSms(kundeseddelId, nu)`, der sender én `afslag`-SMS, når alle varer er afgjort, og ingen er modtaget. Historiske kundesedler springes over (FR-022, FR-023, FR-030d, SC-009)
- [ ] T084 [US10] Udvid `backend/src/business/svarService.js`, så `smsService.vurderAutomatiskSms` kaldes, efter en vare er blevet `ikke_tilgaengelig` (FR-023)
- [ ] T085 [US10] Udvid `frontend/public/js/butik.js`, så alle SMS'er på en kundeseddel (type, tekst og tidspunkt eller fejl) vises i detaljevisningen (FR-029)
- [ ] T086 [US10] Test: opret `db/seeds/test/us10_delvist_og_ingen.sql` og `backend/tests/integration/us10_ikke_tilgaengelig.test.js` med `smsGateway` mocket (US10 accept 1–2, SC-009)

**Checkpoint**: Quickstart trin 8 virker.

---

## Fase 13: User Story 11 – Automatisk udløb efter 5 dage (P2, 3 SP)

**Mål**: Varer uden ja udløber efter 5 døgn, og kunden får besked efter SMS-reglerne.

**Uafhængig test**: Med seed `us11` sættes åbne varer til `udloebet` af `udloebService.koer(nu + 6 dage)`,
og varer med ja røres ikke (US11 accept 1–3).

- [ ] T087 [US11] Opret `backend/src/business/udloebService.js` med `koer(nu)`: åbne, ikke-historiske varer, hvor data-model.md `kundeseddel.frist` er passeret, får data-model.md `varelinje.status` = `udloebet` og `varelinje.status_aendret` = nu og en `status_aendret`-notifikation, og derefter kaldes `smsService.vurderAutomatiskSms` for hver berørt kundeseddel (FR-025, FR-030d, SC-005, research R9)
- [ ] T088 [US11] Opret `backend/src/jobs/jobs.js` med `startJobs()`: kører `udloebService.koer(new Date())` én gang ved opstart og derefter efter `JOB_CRON` med `node-cron`. Kald `startJobs()` fra `backend/src/server.js` (research R9)
- [ ] T089 [US11] Test: opret `db/seeds/test/us11_gammel_forespoergsel.sql` og `backend/tests/integration/us11_udloeb.test.js`, der kalder `udloebService.koer` med et `nu` 6 dage frem (US11 accept 1–3)

**Checkpoint (M2)**: Quickstart trin 6–9 virker, og testene for US4 og US6–US11 er grønne.

---

## Fase 14: User Story 12 – Log på som ledelse (P3, 2 SP)

**Mål**: En leder logger på med rollen Ledelse og kommer ind på nøgletalssiden. Lederen har ikke adgang
til butiksfunktioner.

**Uafhængig test**: Login som Ledelse giver adgang til nøgletal og 403 på butiksendpoints (US12
accept 1–2).

- [ ] T090 [US12] Sørg for i `backend/src/business/authService.js`, at rollen `ledelse` gemmer det indtastede navn som lederens navn i sessionen og har `butikId = null`. Verificeres af T093 (FR-002, FR-003)
- [ ] T091 [US12] Opret `frontend/public/ledelse.html` med en topbjælke (lederens navn, log ud) og en tom sektion til nøgletal
- [ ] T092 [US12] Opret `frontend/public/js/ledelse.js`: kalder `GET /api/auth/mig`, sender ikke-ledere tilbage til login og håndterer log ud (FR-003)
- [ ] T093 [US12] Test: opret `backend/tests/integration/us12_ledelse_login.test.js` (ingen seed). Dækker login som Ledelse med navn, afvisning ved tomme felter og `403` på `POST /api/kundesedler` for en leder (US12 accept 1–2, FR-003)

---

## Fase 15: User Story 13 – Nøgletal for hele kæden (P3, 5 SP)

**Mål**: Ledelsen ser nøgletal for kæden, eventuelt afgrænset til en periode.

**Uafhængig test**: Med seed `us13` svarer alle tal i `GET /api/noegletal` præcis til seed-dataene, med
og uden periode (US13 accept 1–2, SC-008).

- [ ] T094 [US13] Opret `backend/src/persistence/noegletalRepository.js` med parametriserede SQL-queries, der tager `fra`, `til` og en valgfri `butikId`: antal forespørgsler, antal forsendelser (ja-svar), alle 7 butikker sorteret efter sendte varer (data-model.md `varelinje.afsender_butik_id`), alle 7 butikker sorteret efter modtagne varer, top 10 varer pr. varenummer og kategori, fordeling på status og gennemsnitlig tid fra oprettelse til ja-svar. Historiske data indgår (FR-026, FR-028, FR-031)
- [ ] T095 [US13] Opret `backend/src/business/noegletalService.js` med `hent({ fra, til, butikKode })`: validerer perioden (`fra ≤ til`), slår butik op og samler svaret i formatet `Noegletal` fra contracts/openapi.yaml (FR-026, FR-028)
- [ ] T096 [US13] Opret `backend/src/presentation/noegletalController.js` med `GET /noegletal`, og registrér den i `routes.js` bag `kraeverLedelse`
- [ ] T097 [US13] Udfyld nøgletalssektionen i `frontend/public/ledelse.html`: periodevælger (fra/til), nøgletalskort (forespørgsler, forsendelser, gennemsnitlig tid), tabeller for "sender mest", "modtager mest" og "top 10 varer" og en statusfordeling (SC-007)
- [ ] T098 [US13] Udvid `frontend/public/js/ledelse.js`: henter `/api/noegletal` ved indlæsning og ved ændret periode og viser tallene på dansk (US13 accept 1–2)
- [ ] T099 [US13] Test: opret `db/seeds/test/us13_noegletal.sql` (kendte tal på tværs af butikker, datoer og statusser, inklusive historiske rækker) og `backend/tests/integration/us13_noegletal_kaede.test.js` (US13 accept 1–2, SC-008)

---

## Fase 16: User Story 14 – Nøgletal for en enkelt butik (P3, 2 SP)

**Mål**: Ledelsen vælger en butik og ser de samme nøgletal for den butik.

**Uafhængig test**: Med seed `us13` og `butik=VE` passer tallene til Vejles data (US14 accept 1).

- [ ] T100 [US14] Sørg for i `backend/src/persistence/noegletalRepository.js` og `backend/src/business/noegletalService.js`, at `butik=` afgrænser til kundesedler, som butikken har oprettet, eller varer, den har sendt. Ukendt butikskode giver 400. Verificeres af T102 (FR-027)
- [ ] T101 [US14] Tilføj en butiksvælger ("Hele kæden" + de 7 butikker fra `/api/butikker`) i `frontend/public/ledelse.html` og `frontend/public/js/ledelse.js`, som genindlæser nøgletallene ved valg (FR-027, SC-007)
- [ ] T102 [US14] Test: opret `backend/tests/integration/us14_noegletal_butik.test.js`, som genbruger `db/seeds/test/us13_noegletal.sql` (US14 accept 1)

**Checkpoint**: Quickstart trin 10 virker.

---

## Fase 17: User Story 15 – Historiske forespørgsler med i systemet (P3, 5 SP)

**Mål**: Ved første opstart importeres de 7 butiksfaner fra `db/import/Vareudveksling.xlsx` én gang, og de historiske data indgår i
nøgletallene.

**Uafhængig test**: Med et lille test-regneark importeres alle rækker med de rigtige kategorier og
statusser, og importen springes over anden gang (US15 accept 1–5).

- [ ] T103 [US15] Opret `backend/src/business/importRegler.js` med de rene funktioner `findOverskrift(raekker)` (rækken med "Varenavn"), `mapKolonner(overskrift)` (kolonnenavne og butiksnavne som `ROS`/`Ro`/`RO` og `HI`/`HIL`/`Hill` → felt og butik.kode), `udledDato(vaerdi)` (Excel-dato eller tekst som `1/10-2026`), `udledKategori(stoerrelse)` (`US 9,5`, `12.5`, `us 5 (Eu 36)` → løbesko) og `udledStatus(svarIFanensRaekkefoelge)` (første "ja" fra venstre i fanens egen kolonnerækkefølge, uden at skelne mellem store og små bogstaver, andre svar end ja/nej ignoreres) (FR-030b, FR-030c, data-model.md *Regler for import*, research R8)
- [ ] T104 [US15] Opret `backend/src/business/importService.js` med `koer(filsti)`: stopper, hvis `importKoerselRepository.findes()`. Ellers læses fanerne `KBH`, `LY`, `RO`, `Hill`, `VE`, `AAL` og `AAR` med `exceljs` (andre faner ignoreres), tomme rækker springes over, og kundesedler, varelinjer og svar indsættes i én transaktion med data-model.md `kundeseddel.historisk` og `varelinje.historisk` = 1 ved hjælp af `importRegler.js`. Til sidst registreres data-model.md `import_koersel.tidspunkt`, `import_koersel.antal_raekker` og `import_koersel.filer`. Ingen validering efter FR-005–FR-011, ingen SMS, ingen notifikationer (FR-030, FR-030a, FR-030d, research R8)
- [ ] T105 [US15] Udvid `backend/src/server.js`, så `importService.koer('/app/db/import/Vareudveksling.xlsx')` kører før `startJobs()` og logger "Import: N rækker fra 7 faner" eller "Import springes over" (quickstart *Start*)
- [ ] T106 [US15] Gennemgå `db/import/Vareudveksling.xlsx` (lagt ind 2026-12-07) for kundenavne og telefonnumre i "Bemærkninger" og fjern dem, før filen bruges (research R8, manuel opgave for gruppen)
- [ ] T107 [US15] Test: opret `backend/tests/integration/us15_import.test.js`, som selv bygger et lille regneark med `exceljs` i en midlertidig mappe (2–3 rækker kopieret fra `Vareudveksling.xlsx` pr. fane, med overskrift længere nede, forskellig kolonnerækkefølge, "10,5", "M", "one size", manglende stylenr., Excel-dato og tekstdato og blandet "Nej"/"ja"). Dækker antal importerede rækker, historisk-markering, kategori, status, afsender og at anden kørsel springes over (US15 accept 1–5)

---

## Fase 18: User Story 16 – Kundens persondata slettes efter brug (P3, 2 SP)

**Mål**: Kundens navn og telefon anonymiseres 30 dage efter, at kundesedlen er afsluttet. Nøgletal
påvirkes ikke.

**Uafhængig test**: Med seed `us16` anonymiserer `anonymiseringService.koer(nu)` kun afsluttede
kundesedler, der er ældre end 30 dage (US16 accept 1–3).

- [ ] T108 [US16] Opret `backend/src/business/anonymiseringService.js` med `koer(nu)`: for hver kundeseddel, hvor data-model.md `kundeseddel.afsluttet` er mindst 30 døgn gammel, og `kundeseddel.anonymiseret` er NULL, ryddes `kundeseddel.kunde_navn`, `kundeseddel.kunde_telefon`, `sms_besked.modtager` og `sms_besked.tekst` præcis som i data-model.md *Anonymisering* (FR-032, SC-010)
- [ ] T109 [US16] Udvid `backend/src/jobs/jobs.js`, så `anonymiseringService.koer` også kører ved opstart og efter `JOB_CRON` (research R9)
- [ ] T110 [US16] Test: opret `db/seeds/test/us16_afsluttet_gammel.sql` (en kundeseddel afsluttet for 31 dage siden, en for 10 dage siden og en, der ikke er afsluttet) og `backend/tests/integration/us16_anonymisering.test.js`. Dækker at nøgletallene er uændrede før og efter (US16 accept 1–3)

**Checkpoint (M3)**: Quickstart trin 10–11 virker, og alle tests er grønne.

---

## Fase 19: Afslutning og tværgående

- [ ] T111 Kør hele testsuiten med response-validering slået til, og ret `backend/openapi.yaml`, så den passer til koden. Kopiér ændringer tilbage til `specs/001-vareforespoergsel-mellem-butikker/contracts/openapi.yaml` (constitution 2.2 og 3.3)
- [ ] T112 Gennemgå `frontend/public/` efter denne tjekliste: en kundeseddel med én vare kan oprettes på under 1 minut (SC-001), en vare kan besvares med ét klik plus en valgfri kommentar (SC-002), en leder finder nøgletal for kæden og for en butik på under 30 sekunder (SC-007), al tekst er på dansk, hver status har sin egen farve og tekst, og hver fejlbesked siger, hvad der skal rettes
- [ ] T113 Tjek lagdelingen: ingen fil i `backend/src/persistence/` importerer fra `business/` eller `presentation/`, og ingen fil i `business/` importerer fra `presentation/` (constitution 3.1, research R2)
- [ ] T114 Opret `README.md` i roden med start (`cp .env.example .env`, `docker compose up --build`), adresser, testkommandoer og en kort forklaring af de tre lag
- [ ] T115 Gennemfør quickstart.md trin 1–11 manuelt fra en tom database (`docker compose down -v`), og ret de fejl, der dukker op
- [ ] T116 Opdatér `spec.md` og `plan.md`, hvis implementeringen har ændret krav eller arkitektur, og opdatér ansvarsfordelingen i `plan.md` (constitution 2.2)

---

## Afhængigheder og rækkefølge

### Faser

- **Fase 1 (Setup)** → **Fase 2 (Fundament)** → stories → **Fase 19 (Afslutning)**.
- Fase 2 blokerer alle stories.

### Stories

To slags afhængighed:
- **Afhænger af (spec)**: hvilke stories brugeren skal have, før storyen giver mening (fra spec.md).
- **Bygger videre på kode fra**: hvilke filer fra tidligere stories opgaverne udvider.

| Story | Afhænger af (spec) | Bygger videre på kode fra | Uafhængig test via |
|---|---|---|---|
| US1 | Ingen | Fundament | ingen seed |
| US2 | US1 | US1 (login og `butik.html`) | ingen seed |
| US3 | US2 | US2 (`varelinjeValidering.js`, vareformular) | unit-test |
| US5 | US1, US2 | US1 | `us05` |
| US4 | US2 | US2, US3 | ingen seed |
| US6 | US5 | US5 (`svarService.js`) | `us06` |
| US7 | US5 | US2 (`kundeseddelService.js`) | `us07` |
| US8 | US5 | US7 (visning af egne kundesedler) | `us08` |
| US9 | US8 | US8 | `us09` |
| US10 | US6 (eller US11) | US9 (`smsService.js`), US6 | `us10` |
| US11 | US2 | US10 (`vurderAutomatiskSms`) | `us11` |
| US12 | Ingen | US1 | ingen seed |
| US13 | US12 | US12 | `us13` |
| US14 | US13 | US13 | `us13` |
| US15 | Ingen | Fundament | test-regneark |
| US16 | US9, US10 | US9 (`kundeseddel.afsluttet`), US11 (`jobs.js`) | `us16` |

Takket være seedfilerne kan hver story **testes** alene, selv om koden bygger videre på tidligere
stories (spec: afklaring om INVEST Independent).

### Inden for hver story

Business → presentation (controller + `routes.js`) → frontend → test.

## Parallelle muligheder

Fase 1–2 laves i fællesskab (opgaverne fordeles internt). Derefter arbejder hver person på sine egne stories. Sporene følger kolonnen
*Bygger videre på kode fra*, så en person som regel bygger videre på sin egen kode:

| Spor | Stories (i rækkefølge) | SP | Kan starte, når |
|---|---|---|---|
| A: Opret | US1 → US2 → US3 → US4 | 12 | Fase 2 er færdig |
| B: Svar og status | US5 → US6 → US7 → US16 | 10 | US1 er færdig (US7 kræver US2, US16 kræver US9 og US11) |
| C: Modtagelse og SMS | US8 → US9 → US10 → US11 | 12 | US7 er færdig (US10 kræver også US6) |
| D: Ledelse og data | US15 → US12 → US13 → US14 | 14 | Fase 2 er færdig (US12 kræver US1) |

Mens et spor venter på en anden story, kan personen skrive storyens seedfil i `db/seeds/test/`, hjælpe
på det spor, der blokerer, eller tage US15, som kun kræver fundamentet.

**Arbejdsgang**:
- Én branch pr. story, fx `us05-besvar`, oprettet fra en opdateret `main`.
- Pull `main` ofte, især når en story, man bygger videre på, er merget.
- PR til `main`, når storyens test er grøn. En fra et andet spor reviewer, så alle kender hele koden.
- Filer, som flere spor udvider (`routes.js`, `kundeseddelService.js`, `butik.html`, `jobs.js`): tilføj
  nye funktioner og ruter uden at omskrive de eksisterende, så merge-konflikter bliver små.
- Navnene på sporene skrives i *Ansvarsfordeling* i [plan.md](./plan.md#ansvarsfordeling).

## Implementeringsstrategi

1. **M0**: Fase 1–2. Stop og tjek, at `docker compose up` starter alt, og at `/api/docs` virker.
2. **M1 (MVP)**: US1 → US2 → US3 → US5. Stop og gennemfør quickstart trin 1–5.
3. **M2**: US4 → US6 → US7 → US8 → US9 → US10 → US11. Stop og gennemfør quickstart trin 6–9.
4. **M3**: US12 → US13 → US14 → US15 → US16. Stop og gennemfør quickstart trin 10–11.
5. **Afslutning**: Fase 19.

Efter hver story: kør testen for storyen, kør alle tests og commit (gruppen committer selv,
constitution 1.1).
