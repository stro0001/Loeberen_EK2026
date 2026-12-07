# Quickstart: Vareforespørgsel mellem butikker

**Formål**: Vise, at systemet virker fra ende til anden. Det er en guide til at starte og afprøve
systemet, ikke implementeringskode. API-detaljer står i [contracts/openapi.yaml](./contracts/openapi.yaml)
og datamodellen i [data-model.md](./data-model.md).

## Forudsætninger

- Docker Desktop med Docker Compose v2
- Repoet er klonet, og `db/import/Vareudveksling.xlsx` med de 7 butiksfaner ligger i repoet (uden
  kundens navn og telefon, se research R8)

## Start

```bash
cp .env.example .env        # udfyld passwords, SESSION_SECRET og SMS_API_KEY
docker compose up --build
```

| Adresse | Hvad |
|---|---|
| http://localhost:8080 | Frontend (login) |
| http://localhost:3000/api/docs | Swagger UI |
| http://localhost:4000 | sms-simulatorens telefon-indbakke |

**Forventet**: Alle 4 containere kører. Backend-loggen viser "Import: N rækker fra 7 filer" ved første
opstart og "Import springes over" ved de følgende opstarter.

## Afprøvning (følger prioriteterne)

### P1: Mindste brugbare løsning (US1, US2, US3, US5)
1. Log på som **Roskilde** med et vilkårligt navn og password. Prøv også med tomt password:
   login skal afvises.
2. Opret en kundeseddel med en løbesko (kategori først, så størrelse fra US-listen og køn).
   Skift kategori til tilbehør, og tjek at størrelse, køn og farve forsvinder og nulstilles.
3. Gem uden varenummer: kundesedlen skal afvises med en besked om, hvad der mangler.
4. Log på som **Aarhus** i et andet browservindue (eller privat vindue). Notifikationen skal vises
   inden for 1 minut. Svar **ja** med kommentaren "Sendes i morgen".
5. Log på som **Vejle**: varen er vist som løst, og "ja" kan ikke vælges.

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
10. Log på med rollen **Ledelse**. Nøgletal for hele kæden vises, inklusive historiske data. Vælg
    **Vejle** og en periode: tallene ændrer sig. Prøv at åbne butikssiden: det giver adgang nægtet.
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

## Nulstil alt (inkl. ny import)

```bash
docker compose down -v && docker compose up --build
```
