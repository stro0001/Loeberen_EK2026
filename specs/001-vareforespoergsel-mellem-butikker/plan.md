# Implementation Plan: Vareforespørgsel mellem butikker

**Branch**: `speckit-plan` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-vareforespoergsel-mellem-butikker/spec.md`

## Summary

En webplatform, hvor Løberens 7 butikker opretter kundesedler for varer, de ikke har på lager. Hver
kundeseddel sendes automatisk som forespørgsel til de 6 andre butikker, som svarer ja/nej pr. vare.
Det første ja vinder, 6 nej giver "ikke tilgængelig", og varer uden ja udløber efter 5 dage. Den
oprettende butik markerer varer som modtaget, og kunden får en dansk SMS via en selvbygget
sms-simulator. Ledelsen ser nøgletal for kæden og pr. butik. Systemet starter tomt: Løberens nuværende
Google Sheet bruges kun som forlæg og importeres ikke. Kundens persondata anonymiseres 30 dage efter
afslutning.

**Teknisk tilgang**: 3-lags arkitektur (ren HTML/CSS/JS → Node.js/Express REST API → MySQL), kørt
med `docker compose up`. API'et er contract-first med OpenAPI og Swagger UI. Login sker med én
adgangskode pr. butik og ledelse (scrypt-hash i `.env`) og server-side sessions, og døgnjobs kører med node-cron. Begrundelser står i [research.md](./research.md).

**Ændringer i spec'en** (constitution 2.2):
- Login er ændret til et simuleret login uden faste brugere (US1, US12, FR-001 til FR-003, afklaring 2026-12-07).
- Efter analyze 2026-12-07: en vare med ja forsvinder hos de andre butikker (FR-014, FR-016), og
  importen af historiske data er udgået (US15, FR-030 til FR-031). Constitution er opdateret til 2.0.0.
- Efter frontend-redesign 2026-12-08: login med én adgangskode pr. rolle i stedet for simuleret login
  (FR-001), feltregler på kundesedlen (FR-011a), køn Junior, ny standard-SMS, top 5 varer og
  varekatalog med ét varenavn pr. stylenr (FR-011b).
- Efter varesortiment 2026-12-14: varenummer hedder nu stylenr overalt, og det må have bogstaver,
  tal, - og / (FR-011a). Varekataloget har Løberens varesortiment som grundlag med låste navne, og
  varenavnet giver forslag med stylenr (FR-011b). Constitution er opdateret til 3.0.0 (3.2 startdata).

## Technical Context

**Language/Version**: JavaScript, Node.js 20 LTS (backend, frontend-server og sms-simulator). Ren
HTML5/CSS3/ES2020-moduler i browseren.

**Primary Dependencies**:
- Backend: `express`, `mysql2`, `express-session`, `swagger-ui-express`, `express-openapi-validator`,
  `yaml`, `node-cron`
- Frontend-server: `express`, `http-proxy-middleware`
- sms-simulator: `express`

**Storage**: MySQL 8.0 (source of truth) i et Docker-volume. Skema i `db/schema.sql`. Databasen starter
tom bortset fra de 7 butikker.

**Testing**: Jest + Supertest. Unit-tests af business-laget og integrationstests mod MySQL i Docker
(`db-test`) med forudindlæste SQL-seeds pr. user story.

**Target Platform**: Docker-containere (Linux) på en udviklermaskine. Brugere åbner siden i en
moderne browser (Chrome, Safari, Edge).

**Project Type**: Web application (frontend + backend + database + sms-simulator).

**Performance Goals**: Nye forespørgsler og statusskift er synlige inden for 1 minut (SC-003/004,
polling hvert 20. sekund). Nøgletal vises på under 30 sekunder efter login (SC-007), dvs. under
2 sekunder pr. forespørgsel.

**Constraints**: Alt kører med `docker compose up` (3.4). Hemmeligheder kun i `.env` (3.4).
Afhængigheder kun nedad (3.1). Der må ikke ligge rigtige kunders persondata i repoet. Al
brugertekst og alle SMS'er er på dansk.

**Scale/Scope**: 7 butikker med få samtidige brugere pr. butik. Cirka
3 sider i frontend, ~15 endpoints og 15 user stories (US15 er udgået).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Regel | Status | Hvordan |
|---|---|---|---|
| 1.1–1.2 | Ingen commit/push uden tilladelse | ✅ | Agenten laver kun lokale filer. Gruppen committer selv |
| 2.1 | Spec Kit-rækkefølge | ✅ | Constitution → spec → clarify → **plan** → tasks |
| 2.2 | Bagudrettet opdatering | ✅ | spec.md, research.md, data-model.md, quickstart.md og plan.md er opdateret med ændringerne fra 2026-12-07 og 2026-12-08 |
| 3.1 | 3-lags, afhængigheder nedad | ✅ | frontend → `/api` → presentation → business → persistence → MySQL (R2, R3) |
| 3.2 | MySQL er source of truth, systemet starter med butikker og varesortiment, Google Sheet kun som forlæg | ✅ | De 7 butikker seedes i `schema.sql` og varesortimentet i `db/seeds/varesortiment.sql`. Arket ligger i `Metoder/` (constitution 3.0.0) |
| 3.3 | REST/JSON + Swagger koblet på backend og i overensstemmelse med koden | ✅ | Contract-first `openapi.yaml`, `/api/docs`, validator (R6) |
| 3.4 | Alt i Docker, `docker compose up`, `.env` ikke committet | ✅ | 4 services + `db-test`-profil, `.env.example` (R14) |
| 3.5 | SMS via HTTP/JSON til egen sms-simulator, adresse og nøgle i `.env` | ✅ | [contracts/sms-simulator.md](./contracts/sms-simulator.md) (R10) |
| 4 | Ren, modulær og testbar kode med faste navnekonventioner | ✅ | Lagdeling, R13-konventioner, Jest |
| 4 | Agenten forklarer lag + task ved kodegenerering | ⏳ | Gælder under `/speckit-implement` |
| 5 | Stories følger CCC/INVEST, og alle FR'er er sporet | ✅ | Uændret. Story-mapping er vist nedenfor |

**Resultat før Phase 0**: Bestået. **Efter Phase 1**: Bestået, ingen overtrædelser (se *Complexity
Tracking*).

## Project Structure

### Documentation (this feature)

```text
specs/001-vareforespoergsel-mellem-butikker/
├── spec.md              # Krav og user stories (opdateret 2026-12-07)
├── plan.md              # Denne fil
├── research.md          # Phase 0: tekniske beslutninger og begrundelser
├── data-model.md        # Phase 1: tabeller, tilstande og anonymiseringsregler
├── quickstart.md        # Phase 1: start og afprøvning
├── contracts/
│   ├── openapi.yaml     # Phase 1: REST API (kopieres til backend/openapi.yaml)
│   └── sms-simulator.md # Phase 1: SMS-udbyderens API
├── checklists/
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
docker-compose.yml          # db, backend, frontend, sms-simulator (+ db-test under profil "test")
.env.example                # alle variabler uden hemmeligheder
.gitignore                  # .env, node_modules

db/                         # DATALAG
├── schema.sql              # tabeller + seed af de 7 butikker (køres af MySQL ved første opstart)
├── migrations/             # ændringer til en eksisterende database (2026-12-08_varekatalog.sql,
│                           #   2026-12-14_stylenr_varesortiment.sql)
└── seeds/
    ├── varesortiment.sql   # Løberens varesortiment (1584 stylenr), indlæses efter schema.sql
    └── test/               # forudindlæste testdata pr. user story (us02_…sql, us05_…sql, …)

backend/                    # LOGIKLAG (REST API)
├── Dockerfile
├── package.json
├── openapi.yaml            # kontrakten (contract-first)
├── scripts/lavAdgangskoder.js  # laver scrypt-hashes til ADGANGSKODE_-linjerne i .env
├── src/
│   ├── app.js              # Express-opsætning: session, validator, swagger, routes
│   ├── server.js           # start: jobs → listen
│   ├── presentation/       # HTTP: routes.js (samlet router), controllers, middleware/adgang.js
│   │                       #   (kraeverLogin, kraeverButik, kraeverLedelse)
│   ├── business/           # services: auth, kundeseddel, forespoergsel, svar, status, notifikation,
│   │                       #   sms, udloeb, anonymisering, noegletal, butik, vare (varekatalog) + varelinjeValidering,
│   │                       #   smsTekster, adgangskode.js (scrypt), visning.js (svar i kontraktens
│   │                       #   format), fejl.js (fejlklasser)
│   ├── persistence/        # repositories (rå SQL via mysql2, inkl. noegletalRepository og vareRepository),
│   │                       #   db.js (pool + transaktioner), smsGateway.js, adgangskodeKilde.js (læser .env)
│   └── jobs/               # node-cron-planlægning (kalder business-services)
└── tests/
    ├── unit/               # business-laget med falske repositories
    ├── integration/        # Supertest + MySQL (db-test) + seeds pr. story
    └── hjaelpere/          # testDb.js (nulstil + seed), logPaa.js (agent med session)

frontend/                   # PRÆSENTATIONSLAG
├── Dockerfile
├── server.js               # statiske filer + proxy /api → backend
└── public/
    ├── login.html
    ├── butik.html          # kundesedler, indgående forespørgsler, notifikationer
    ├── ledelse.html        # nøgletal
    ├── css/styles.css
    ├── img/                # logo og baggrund
    └── js/                 # api.js (fetch-wrapper), login.js, butik.js, ledelse.js, kategoriFelter.js,
                            #   grafer.js (diagrammer til nøgletal), ikoner.js

sms-simulator/              # EKSTERN TJENESTE (simuleret SMS-udbyder)
├── Dockerfile
├── server.js               # POST/GET /api/sms
└── public/index.html       # iPhone-agtig indbakke
```

**Structure Decision**: Web application med fire services i roden, som hver er sin egen Docker-container.
Mappenavnene i backend (`presentation`/`business`/`persistence`) følger undervisningens `example-node` og
gør 3-lags-reglen synlig: en fil må kun importere fra sit eget lag eller laget under. Frontend kender kun
URL'en `/api`.

## Milepæle (følger prioriteterne)

| Milepæl | Indhold | Done når |
|---|---|---|
| **M0 Fundament** | Docker Compose, `.env.example`, `db/schema.sql`, backend-skelet med `/api/health` og Swagger, frontend-server med proxy, sms-simulator-skelet, Jest-opsætning | `docker compose up` starter alt, og `/api/docs` viser kontrakten |
| **M1 P1: Mindste brugbare løsning** | US1, US2, US3, US5 | Quickstart trin 1–5 virker, og testene for de 4 stories er grønne |
| **M2 P2: Hele flowet** | US4, US6, US7, US8, US9, US10, US11 | Quickstart trin 6–9 virker, og SMS'er ses i indbakken |
| **M3 P3: Ledelse og data** | US12, US13, US14, US16 | Quickstart trin 10–11 virker |

## User story → lag og filer

| Story | Frontend | Backend (business) | API | Testdata |
|---|---|---|---|---|
| US1 Log på som butik | login.html | authService | `/auth/*` | – |
| US2 Opret kundeseddel | butik.html | kundeseddelService, validering | `POST /kundesedler` | – (kun butikker fra schema.sql) |
| US3 Kategori-felter | kategoriFelter.js, butik.html | validering, vareService (FR-011b) | `GET /varer?soeg=`, `GET`/`PATCH /varer/{stylenr}` | – |
| US4 Flere varer | butik.html | kundeseddelService | (samme) | – |
| US5 Besvar | butik.html | svarService (første ja vinder, R5) | `POST /varelinjer/{id}/svar` | us05 |
| US6 Afgjort | butik.html | svarService, forespoergselService | (svar) | us06 |
| US7 Følg status | butik.html, polling | notifikationService | `/notifikationer`, `GET /kundesedler` | us07 |
| US8 Modtaget | butik.html | statusService | `POST /varelinjer/{id}/modtaget` | us08 |
| US9 SMS afhentning | butik.html (udkast) | smsService, smsTekster | `/kundesedler/{id}/sms*` | us09 |
| US10 SMS ikke tilgængelig | – | smsService | (automatisk) | us10 |
| US11 Udløb | – | udloebService + jobs | – | us11 |
| US12 Log på som ledelse | login.html | authService | `/auth/login` | – |
| US13 Nøgletal kæde | ledelse.html | noegletalService | `GET /noegletal` | us13 |
| US14 Nøgletal butik | ledelse.html | noegletalService | `GET /noegletal?butik=` | us13 |
| US16 Anonymisering | – | anonymiseringService + jobs | – | us16 |

## Ændringer under implementering (2026-12-07)

Opdateret efter constitution 2.2, så plan og kode passer sammen:

- **Kontrakten** (`contracts/openapi.yaml`): YAML-fejl rettet (tekster med komma og `[`), nyt skema
  `ValgfriButik` til butikker, der kan være `null`, og et fælles `default`-fejlsvar på alle endpoints, så
  response-validatoren accepterer 401/403/500.
- **Adgang før validering**: adgangskontrollen (`adgang` i `routes.js`) kører før OpenAPI-validatoren, så
  en forkert rolle altid giver 401/403 og aldrig 400.
- **Låsning ved svar**: et svar låser varen (`SELECT … FOR UPDATE`), så to samtidige "sidste nej" eller ja
  behandles ét ad gangen (udvider research R5).
- **MySQL 8-login**: `allowPublicKeyRetrieval` i `persistence/db.js`, fordi backend ellers ikke kan logge
  på en helt ny database. Forbindelsen går kun over Docker-netværket.
- **Nye filer**: `business/butikService.js` (så controlleren ikke springer business-laget over),
  `business/visning.js` og røgtesten `tests/unit/m0_fundament.test.js`.
- **Nøgletal pr. butik og periode**: besluttet under implementering og skrevet ind i spec'en (FR-027, FR-028).

## Ændringer under implementering (2026-12-08)

Opdateret efter constitution 2.2 (fundet af `/speckit-converge`):

- **Login med adgangskode pr. rolle** (FR-001, research R7): hver butik og ledelsen har sin egen
  adgangskode, gemt som scrypt-hash i `.env` (`ADGANGSKODE_KBH` … `ADGANGSKODE_LEDELSE`). Forkert kode
  giver 401. Nye filer: `business/adgangskode.js`, `persistence/adgangskodeKilde.js` og
  `scripts/lavAdgangskoder.js`. Login har ikke længere et navnefelt.
- **Varekatalog** (FR-011b, data-model.md `vare`): ny tabel `vare` med ét varenavn pr. stylenr. Nye
  filer: `business/vareService.js`, `persistence/vareRepository.js` og `presentation/vareController.js`
  (`GET`/`PATCH /varer/{stylenr}` bag `kraeverButik`). Eksisterende databaser migreres med
  `db/migrations/2026-12-08_varekatalog.sql`. Testen er `tests/integration/fr011b_varekatalog.test.js`.
- **Varesortiment og stylenr** (FR-011a, FR-011b, 2026-12-14): `varenummer` er omdøbt til `stylenr` i
  database, API, kode og tests. `vare` har fået `fra_sortiment`, og `db/seeds/varesortiment.sql`
  indlæses i `db` (ikke `db-test`) via `docker-entrypoint-initdb.d`. Nyt endpoint `GET /varer?soeg=`
  giver forslag, mens varenavnet skrives. `PATCH /varer/{stylenr}` giver 409 for låste navne.
  Eksisterende databaser migreres med `db/migrations/2026-12-14_stylenr_varesortiment.sql`.
- **Feltregler og tekster** (FR-011a, FR-010b, FR-024): validering af navn, telefon, stylenr og
  initialer, køn Junior og den nye standard-SMS.
- **Nøgletal** (FR-026): top 5 varer i stedet for top 10 og statusfordeling som cirkeldiagram
  (`frontend/public/js/grafer.js`).

## Ansvarsfordeling

Opdateres løbende ud fra, hvem der pusher og prompter. "udfyldes" betyder, at det ikke er fordelt endnu.

**Gruppen**: Astrid (asfa0002), Nina (nijo0006), stro0001, Freja (frtr0002)

### Spec Kit-trin

| Trin | Ansvarlig |
|---|---|
| Plan | Astrid |
| Tasks + analyze | Nina |
| Converge | Nina |

### Domæner

| Domæne | Omfatter | Ansvarlig |
|---|---|---|
| Docker | `docker-compose.yml`, Dockerfiles, `.env.example` | Nina |
| Database | `db/schema.sql`, seeds | stro0001 |
| Backend | presentation/business/persistence, jobs | Nina |
| Swagger/OpenAPI | `backend/openapi.yaml`, `/api/docs`, validator | Astrid |
| Frontend | `frontend/` (HTML, CSS, JS) | stro0001 |
| sms-simulator | `sms-simulator/`, smsGateway, SMS-tekster | Freja |
| Test | Jest-opsætning, `tests/`, `db/seeds/test/` | Nina |

### User stories

| Story | Prioritet | SP | Ansvarlig |
|---|---|---|---|
| US1 Log på som butik | P1 | 2 | Astrid (spor A) |
| US2 Opret kundeseddel og send forespørgsel | P1 | 5 | Astrid (spor A) |
| US3 Felter der passer til kategorien | P1 | 3 | Astrid (spor A) |
| US4 Flere varer på samme kundeseddel | P2 | 2 | Astrid (spor A) |
| US5 Besvar en forespørgsel | P1 | 3 | stro0001 (spor B) |
| US6 Varen eller forespørgslen er afgjort | P2 | 2 | stro0001 (spor B) |
| US7 Følg status på mine forespørgsler | P2 | 3 | stro0001 (spor B) |
| US8 Markér en vare som modtaget | P2 | 1 | Freja (spor C) |
| US9 Kunden får besked om afhentning | P2 | 5 | Freja (spor C) |
| US10 Besked om varer, der ikke kan skaffes | P2 | 3 | Freja (spor C) |
| US11 Automatisk udløb efter 5 dage | P2 | 3 | Freja (spor C) |
| US12 Log på som ledelse | P3 | 2 | Nina (spor D) |
| US13 Nøgletal for hele kæden | P3 | 5 | Nina (spor D) |
| US14 Nøgletal for en enkelt butik | P3 | 2 | Nina (spor D) |
| US16 Kundens persondata slettes efter brug | P3 | 2 | stro0001 (spor B) |

## Complexity Tracking

Ingen overtrædelser af constitution, så der er intet at retfærdiggøre.
