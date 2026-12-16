# Løberen – vareforespørgsler mellem butikker

Webplatform, hvor Løberens 7 butikker opretter kundesedler for varer, de ikke har på lager. Hver
kundeseddel sendes automatisk som forespørgsel til de 6 andre butikker, som svarer ja/nej pr. vare. Den
første butik, der svarer ja, sender varen, og så forsvinder varen hos de andre. Varenavne foreslås ud fra
Løberens varesortiment, når man skriver. Kunden får en dansk SMS, når varerne er klar, eller hvis de ikke
kan skaffes. Kundesedlen står derefter som *Afventer kundeafhentning*, til butikken markerer den som
afhentet. Ledelsen ser nøgletal for kæden og pr. butik.

Krav, plan og opgaver: [specs/001-vareforespoergsel-mellem-butikker/](specs/001-vareforespoergsel-mellem-butikker/)

## Start

Kræver Docker Desktop med Docker Compose v2.

```bash
cp .env.example .env        # udfyld passwords, SESSION_SECRET og SMS_API_KEY
# Lav adgangskoder til de 7 butikker og ledelsen. Klarteksten vises kun her: gem den.
# Indsæt ADGANGSKODE_-linjerne i .env (kun hashes). Uden dem kan ingen logge ind.
docker compose run --rm --no-deps backend node scripts/lavAdgangskoder.js
docker compose up --build
```

| Adresse | Hvad |
|---|---|
| http://localhost:8080 | Systemet (login) |
| http://localhost:3000/api/docs | Swagger UI med hele API'et |
| http://localhost:4000 | sms-simulatorens telefon-indbakke |

Login: vælg en butik (eller Ledelse), og skriv rollens adgangskode. Hver butik og ledelsen har sin egen
adgangskode, som kun gemmes som scrypt-hash i `.env` (FR-001).

Databasen starter med de 7 butikker og Løberens varesortiment (1584 stylenr med varenavn, FR-011b).
Nulstil alt med `docker compose down -v`.

Er jeres database oprettet før 2026-12-08, mangler varekataloget (fejlen `Table 'loeberen.vare' doesn't
exist`). Migrér den én gang, eller nulstil med `docker compose down -v`:

```bash
docker compose exec -T db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' < db/migrations/2026-12-08_varekatalog.sql
```

Er jeres database oprettet før 2026-12-13, mangler kolonnen `afhentet` til fasen *Afventer kundeafhentning*.
Migrér den én gang:

```bash
docker compose exec -T db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' < db/migrations/2026-12-13_kundeafhentning.sql
```

Er jeres database oprettet før 2026-12-14, hedder kolonnen stadig `varenummer`, og varesortimentet mangler.
Kør migreringen og varesortimentet én gang. **Det sletter alle kundesedler og varer** (butikkerne bliver):

```bash
cat db/migrations/2026-12-14_stylenr_varesortiment.sql db/seeds/varesortiment.sql | \
  docker compose exec -T db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"'
```

## Test

```bash
docker compose --profile test up -d db-test         # testdatabase (tom, uden volume)
docker compose run --rm backend npm test            # alle tests (unit + integration)
docker compose run --rm backend npm run test:unit   # kun business-laget, ingen database
```

Hver user story har sin egen test i `backend/tests/` og bruger forudindlæste testdata fra
`db/seeds/test/`, så den kan køre alene. Integrationstestene nægter at køre mod den rigtige database.

Afprøvning i hånden: [quickstart.md](specs/001-vareforespoergsel-mellem-butikker/quickstart.md).

## Arkitektur: tre lag

Afhængigheder peger kun nedad (constitution 3.1). En fil importerer kun fra sit eget lag eller laget under.

| Lag | Mappe | Ansvar |
|---|---|---|
| Præsentationslag | `frontend/` | HTML, CSS og JavaScript i browseren. Taler kun med backend via `/api` (proxy i `frontend/server.js`) |
| Logiklag | `backend/src/presentation/` | HTTP: routes, controllers og adgangskontrol. Kontrakten `backend/openapi.yaml` validerer alle requests og responses |
| | `backend/src/business/` | Forretningsregler: validering, første ja vinder, 6 × nej, SMS-regler, udløb, anonymisering, nøgletal |
| | `backend/src/persistence/` | SQL mod MySQL (kun `?`-parametre) og `smsGateway.js` (HTTP til SMS-udbyderen) |
| | `backend/src/jobs/` | Natlige jobs (udløb efter 5 døgn og anonymisering efter 30 døgn). Kører også ved opstart |
| Datalag | `db/` | MySQL 8. Skemaet i `db/schema.sql` og varesortimentet i `db/seeds/varesortiment.sql` køres ved første opstart |
| Ekstern tjeneste | `sms-simulator/` | Simuleret SMS-udbyder. Skift `SMS_API_URL` og `SMS_API_KEY` i `.env` for at bruge en rigtig |

Fejlsimulering: sæt `SMS_FEJL_RATE=0.5` i `.env`, så afviser simulatoren halvdelen af SMS'erne, og
"Prøv igen" kan afprøves.
