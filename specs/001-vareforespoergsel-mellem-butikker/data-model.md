# Datamodel: Vareforespørgsel mellem butikker

**Fase**: 1 | **Dato**: 2026-12-07 | **Kilde**: Key Entities i [spec.md](./spec.md) og [research.md](./research.md)

Datalaget er MySQL 8 (source of truth, constitution 3.2). Tabel- og kolonnenavne følger R13
(`snake_case`, dansk uden æøå). Skemaet bliver til `db/schema.sql`.

## Oversigt

```text
butik 1───* kundeseddel 1───* varelinje 1───* svar *───1 butik
  │               │                │
  │               │                ├── afsender_butik_id ──► butik
  │               │                └── stylenr *───1 vare (ét navn pr. stylenr)
  │               └───* sms_besked
  └───* notifikation ──► kundeseddel / varelinje

session             (kun i hukommelsen hos backend, ikke en tabel, R7)
```

**Forespørgsel** (entitet i spec'en) er **ikke en egen tabel**. Der er præcis én forespørgsel pr.
kundeseddel, og den sendes til alle andre butikker. Oprettelsestidspunkt og frist ligger på
`kundeseddel`, og status beregnes ud fra varelinjerne (se *Afledte værdier*).

---

## Tabeller

### butik
Seedes ved første opstart (7 rækker, FR-001). Kan ikke oprettes via systemet.

| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK AUTO_INCREMENT | |
| kode | VARCHAR(4) UNIQUE NOT NULL | `KBH`, `LY`, `HILL`, `RO`, `VE`, `AAL`, `AAR` |
| navn | VARCHAR(50) NOT NULL | København, Lyngby, Hillerød, Roskilde, Vejle, Aalborg, Aarhus |
| sorteringsorden | TINYINT NOT NULL | Fast rækkefølge, når butikker vises i lister |

### kundeseddel
| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK | |
| oprettende_butik_id | INT FK → butik NOT NULL | Fra sessionen, ikke fra request-body (FR-029) |
| initialer | VARCHAR(10) NOT NULL | Påkrævet (FR-005). Kun bogstaver, gemmes med store bogstaver (FR-011a) |
| kunde_navn | VARCHAR(100) NULL | Påkrævet ved oprettelse. Må ikke indeholde tal (FR-011a). Sættes til `NULL` ved anonymisering |
| kunde_telefon | VARCHAR(20) NULL | Påkrævet ved oprettelse, 8 cifre (dansk) eller + og landekode, i alt 8–15 cifre (FR-011a). `NULL` ved anonymisering |
| oprettet | DATETIME NOT NULL | Serverens tid |
| frist | DATETIME NOT NULL | `oprettet + 5 døgn` (FR-025) |
| afsluttet | DATETIME NULL | Sættes, når alle varer er afgjort **og** de nødvendige SMS'er er sendt (FR-032) |
| anonymiseret | DATETIME NULL | Sættes af anonymiseringsjobbet |

### vare
Varekatalog (FR-011b): ét stylenr har ét varenavn. Grundlaget er Løberens varesortiment
(`db/seeds/varesortiment.sql`, 1584 varer, `fra_sortiment = 1`), hvor navnet er låst. Et nyt stylenr
huskes første gang, det bruges, når kundesedlen sendes, og dets navn kan rettes af alle butikker.
Rettelsen slår igennem alle steder, fordi varelinjen kun gemmer stylenummeret. Kategorien hører ikke
til stylenummeret og ligger på varelinjen.

| Kolonne | Type | Regler |
|---|---|---|
| stylenr | VARCHAR(50) PK | Bogstaver, tal, - og /. Gemmes med store bogstaver (FR-011a) |
| varenavn | VARCHAR(150) NOT NULL | Mellemrum før/efter og dobbelte mellemrum fjernes |
| fra_sortiment | BOOLEAN NOT NULL DEFAULT 0 | 1 = fra Løberens varesortiment. Navnet kan ikke rettes |
| oprettet_af_butik_id | INT FK → butik NULL | Butikken, der brugte nummeret første gang (NULL for varesortimentet) |
| oprettet | DATETIME NOT NULL | |
| rettet_af_butik_id | INT FK → butik NULL | Butikken, der senest rettede navnet |
| rettet | DATETIME NULL | Tidspunkt for seneste rettelse |

- Findes stylenummeret, når en kundeseddel oprettes, beholdes det gemte navn (`INSERT ... ON DUPLICATE KEY`).
  Skriver to butikker samme nye nummer samtidig, vinder den første.
- Søgning på varenavn eller stylenr (`GET /varer?soeg=`) giver op til 20 forslag. Navne, der starter
  med søgningen, kommer først.
- Databaser oprettet før 2026-12-08 migreres med `db/migrations/2026-12-08_varekatalog.sql`. Hvert
  varenummer får det navn, der oftest er skrevet.
- Databaser oprettet før 2026-12-14 migreres med `db/migrations/2026-12-14_stylenr_varesortiment.sql`
  efterfulgt af `db/seeds/varesortiment.sql`. Migreringen sletter alle kundesedler og varer,
  omdøber `varenummer` til `stylenr` og tilføjer `fra_sortiment`.

### varelinje
| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK | |
| kundeseddel_id | INT FK → kundeseddel NOT NULL | |
| kategori | ENUM('loebesko','loebetoej','tilbehoer') NOT NULL | Vælges først (FR-006) |
| stylenr | VARCHAR(50) FK → vare NOT NULL | Påkrævet (FR-007). Bogstaver, tal, - og /, store bogstaver (FR-011a). Varenavnet hentes fra `vare` (FR-010a, FR-011b) |
| antal | SMALLINT NOT NULL DEFAULT 1 | ≥ 1 |
| bemaerkning | VARCHAR(500) NULL | Valgfri (fx link til loeberen.dk) |
| stoerrelse | VARCHAR(10) NULL | Løbetøj: `XS,S,M,L,XL` (FR-008). Løbesko: `US 4`–`US 15` i halve numre (FR-009). Tilbehør: NULL |
| koen | ENUM('herre','dame','unisex','junior') NULL | Påkrævet for løbesko/løbetøj, NULL for tilbehør (FR-010b) |
| farve | VARCHAR(50) NULL | Valgfri for løbesko/løbetøj, NULL for tilbehør |
| note | VARCHAR(255) NULL | Kun tilbehør (FR-010) |
| status | ENUM('aaben','afventer_modtagelse','modtaget','ikke_tilgaengelig','udloebet') NOT NULL DEFAULT 'aaben' | Se tilstandsdiagram |
| afsender_butik_id | INT FK → butik NULL | Butikken, der svarede ja først (FR-014) |
| status_aendret | DATETIME NULL | Tidspunkt for seneste statusskift (bruges i nøgletal) |

**Valideringsregler for nye varelinjer** (i `business/varelinjeValidering.js`, FR-011):
- `kategori`, `stylenr` og `varenavn` er påkrævet (navnet gemmes i `vare`, ikke på varelinjen). `antal` er som standard 1 og skal være ≥ 1.
- Løbesko/løbetøj: `stoerrelse` (fra den rigtige liste) og `koen` er påkrævet. `note` skal være tom.
- Tilbehør: `stoerrelse`, `koen` og `farve` skal være tomme.
- En kundeseddel skal have mindst én varelinje.

### svar
| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK | |
| varelinje_id | INT FK → varelinje NOT NULL | |
| butik_id | INT FK → butik NOT NULL | Fra sessionen. Må ikke være den oprettende butik |
| svar | ENUM('ja','nej') NOT NULL | |
| kommentar | VARCHAR(500) NULL | Valgfri (FR-013) |
| tidspunkt | DATETIME NOT NULL | |
| | UNIQUE (varelinje_id, butik_id) | Ét svar pr. butik pr. vare. Et nej kan ikke ændres (antagelse) |

### notifikation
| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK | |
| butik_id | INT FK → butik NOT NULL | Modtageren |
| type | ENUM('ny_forespoergsel','status_aendret') NOT NULL | FR-012, FR-017 |
| kundeseddel_id | INT FK NOT NULL | |
| varelinje_id | INT FK NULL | Ved `status_aendret` |
| tekst | VARCHAR(255) NOT NULL | Fx "Aarhus sender Pegasus 41 (US 9)" |
| laest | BOOLEAN NOT NULL DEFAULT 0 | |
| oprettet | DATETIME NOT NULL | |

### sms_besked
| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK | |
| kundeseddel_id | INT FK NOT NULL | |
| type | ENUM('afhentning','ikke_tilgaengelig','afslag') NOT NULL | FR-021 til FR-023 |
| modtager | VARCHAR(20) NULL | Kundens nummer. `NULL` ved anonymisering |
| tekst | TEXT NOT NULL | Dansk tekst (R10). Erstattes med `[anonymiseret]` efter 30 dage |
| oprettet | DATETIME NOT NULL | |
| sendt | DATETIME NULL | Sat, når sms-simulatoren har svaret 2xx (FR-029) |
| fejl | VARCHAR(255) NULL | Sidste fejl, hvis afsendelsen fejlede. Kan sendes igen |

---

## Tilstandsdiagram: varelinje.status

```text
                 ja-svar (første)                markér modtaget
   ┌───────┐ ─────────────────────► ┌─────────────────────┐ ──────────► ┌──────────┐
   │ aaben │                        │ afventer_modtagelse │             │ modtaget │
   └───────┘                        └─────────────────────┘             └──────────┘
     │   │
     │   └── alle 6 andre butikker har svaret nej ─────► ┌───────────────────┐
     │                                                   │ ikke_tilgaengelig │
     └── frist passeret uden ja (dagligt job) ─────────► ┌──────────┐
                                                         │ udloebet │
                                                         └──────────┘
```

- Kun overgangene ovenfor er tilladt. Alle andre afvises med `409` (fx svar på udløbet vare, markér
  modtaget på en åben vare).
- **Løst** (for de andre butikker) = status ≠ `aaben`.
- **Afgjort** (for kunde-SMS) = `modtaget`, `ikke_tilgaengelig` eller `udloebet`.
  `afventer_modtagelse` er løst, men ikke afgjort.
- Hvert statusskift giver en `notifikation` til den oprettende butik (FR-017). Undtagelsen er `modtaget`,
  som butikken selv har udført.
- **Synlighed for de andre butikker** (FR-014, FR-016): de ser kun varelinjer med status `aaben`. En
  vare forsvinder, så snart den skifter status, og en kundeseddel uden åbne varer vises slet ikke.

## Afledte værdier (beregnes, gemmes ikke)

| Værdi | Regel |
|---|---|
| Forespørgslens synlighed for andre butikker | Vises kun, hvis mindst én varelinje er `aaben`, og kun de åbne varer vises (FR-014, FR-016) |
| Klar til kunde-SMS | Alle varelinjer er afgjort, og der findes ingen sendt SMS af den relevante type |
| SMS-forløb | ≥ 1 `modtaget` → medarbejderen spørges (afhentning, standard eller redigeret), derefter automatisk `ikke_tilgaengelig`-SMS, hvis nogle varer mangler (FR-021, FR-022). 0 `modtaget` → automatisk `afslag`-SMS (FR-023) |
| Kundeseddel afsluttet | Alle varer afgjort og de nødvendige SMS'er sendt → `kundeseddel.afsluttet` sættes |

## Anonymisering (FR-032, US16)

Når `kundeseddel.afsluttet < nu − 30 døgn` og `anonymiseret IS NULL`:
`kunde_navn = NULL`, `kunde_telefon = NULL`, `sms_besked.modtager = NULL`,
`sms_besked.tekst = '[anonymiseret]'` og `anonymiseret = nu`. Varelinjer, svar, statusser og
tidspunkter berøres ikke.

## Indekser (til nøgletal og oversigter)

- `kundeseddel (oprettet)`, `kundeseddel (oprettende_butik_id, oprettet)`
- `varelinje (status)`, `varelinje (kundeseddel_id)`, `varelinje (afsender_butik_id)`
- `notifikation (butik_id, laest)`
