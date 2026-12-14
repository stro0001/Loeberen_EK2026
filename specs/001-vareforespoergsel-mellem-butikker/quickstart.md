# Quickstart: Vareforespørgsel mellem butikker

**Formål**: Vise, at systemet virker fra ende til anden. Det er en guide til at starte og afprøve
systemet, ikke implementeringskode. API-detaljer står i [contracts/openapi.yaml](./contracts/openapi.yaml)
og datamodellen i [data-model.md](./data-model.md).

## Forudsætninger

- Docker Desktop med Docker Compose v2
- Repoet er klonet

## Start

```bash
cp .env.example .env        # udfyld passwords, SESSION_SECRET og SMS_API_KEY
# Lav adgangskoder til de 7 butikker og ledelsen. Klarteksten vises kun her: gem den.
# Indsæt ADGANGSKODE_-linjerne i .env (kun hashes). Uden dem kan ingen logge ind.
docker compose run --rm --no-deps backend node scripts/lavAdgangskoder.js
docker compose up --build
```

| Adresse | Hvad |
|---|---|
| http://localhost:8080 | Frontend (login) |
| http://localhost:3000/api/docs | Swagger UI |
| http://localhost:4000 | sms-simulatorens telefon-indbakke |

Er jeres database oprettet før 2026-12-08, skal varekataloget migreres én gang (FR-011b):

```bash
docker compose exec -T db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' < db/migrations/2026-12-08_varekatalog.sql
```

Er jeres database oprettet før 2026-12-14, skal den have stylenr og Løberens varesortiment én gang
(FR-011a, FR-011b). **Det sletter alle kundesedler og varer** (butikkerne bliver):

```bash
cat db/migrations/2026-12-14_stylenr_varesortiment.sql db/seeds/varesortiment.sql | \
  docker compose exec -T db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"'
```

**Forventet**: Alle 4 containere kører. Databasen indeholder de 7 butikker og Løberens varesortiment
(1584 stylenr, FR-011b). Der er ingen historiske kundesedler (research R8).

## Afprøvning (følger prioriteterne)

### P1: Mindste brugbare løsning (US1, US2, US3, US5)
1. Log på som **Roskilde** med Roskildes adgangskode. Prøv også med tom adgangskode og med en
   anden butiks adgangskode: login skal afvises.
2. Opret en kundeseddel med en løbesko (kategori først, så størrelse fra US-listen og køn).
   Skift kategori til tilbehør, og tjek at størrelse, køn og farve forsvinder og nulstilles.
3. Gem uden stylenr: kundesedlen skal afvises med en besked om, hvad der mangler.
3a. Skriv "infinion" i varenavn (feltet før stylenr): der vises forslag med navn og stylenr. Vælg ét,
    og stylenummeret udfyldes. Der er ingen **Ret navn**-knap, fordi navnet kommer fra varesortimentet.
3b. Slet et ord i varenavnet: stylenummeret ryddes, og der vises nye forslag (FR-011b).
    Skriv i stedet stylenr `1142-m10802hr` med små bogstaver: det bliver til store, og varenavnet
    "New Balance Infinion 1080 v15" udfyldes.
3c. Opret en kundeseddel med et nyt stylenr, fx `TEST-1`, og et navn. Opret endnu en med samme stylenr:
    varenavnet udfyldes og låses. Tryk **Ret navn**, ret det, og gem. Den første kundeseddel viser nu
    også det rettede navn (FR-011b).
4. Log på som **Aarhus** i et andet browservindue (eller privat vindue). Notifikationen skal vises
   inden for 1 minut. Svar **ja** med kommentaren "Sendes i morgen".
5. Log på som **Vejle**: varen er forsvundet fra *Indgående forespørgsler*, fordi Aarhus allerede sender
   den (FR-014).

### P2: Hele flowet (US4, US6 til US11)
6. Som Roskilde: varen står som "afventer modtagelse" (Aarhus). Markér den **modtaget**.
7. Vælg "send standardbesked". Åbn http://localhost:4000: kunden har fået én dansk afhentnings-SMS.
8. Opret en kundeseddel med 2 varer. Lad de 6 andre butikker svare nej til den ene og ja til den
   anden. Markér den modtaget, og send SMS. Kunden får afhentnings-SMS + SMS om varen, der ikke er
   tilgængelig.
9. **Udløb** (simulér 5 dage): ryk oprettelsestidspunktet tilbage i databasen, og genstart backend
   (jobbet kører ved opstart):
   ```bash
   docker compose exec db mysql -u root -p loeberen \
     -e "UPDATE kundeseddel SET oprettet = NOW() - INTERVAL 6 DAY, frist = NOW() - INTERVAL 1 DAY WHERE id = <id>;"
   docker compose restart backend
   ```
   Forventet: åbne varer er `udloebet`, og kunden har fået afslags-SMS'en, hvis ingen varer kom.

### P3: Ledelse og data (US12 til US16)
10. Log på med rollen **Ledelse**. Nøgletal for hele kæden vises for de kundesedler, der er oprettet i trin 1–9. Vælg
    **Vejle** og en periode: tallene ændrer sig. Prøv at åbne `butik.html`: lederen sendes tilbage til login, og API'et svarer 403.
11. **Anonymisering**: sæt `afsluttet = NOW() - INTERVAL 31 DAY` på en kundeseddel, og genstart
    backend. Navn og telefon er nu tomme, og SMS-teksten er `[anonymiseret]`. Nøgletallene er uændrede.

## Automatiske tests

```bash
docker compose --profile test up -d db-test
docker compose run --rm backend npm test          # unit + integration (Jest + Supertest)
docker compose run --rm backend npm run test:unit # kun business-laget, ingen database
```

**Forventet**: Alle tests er grønne. En test pr. user story bruger sin egen seedfil i
`db/seeds/test/` (fx `us05_aaben_forespoergsel.sql`), så den kan køre alene.

## Nulstil alt

```bash
docker compose down -v && docker compose up --build
```
