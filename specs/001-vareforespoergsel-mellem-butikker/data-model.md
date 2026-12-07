# Datamodel: Vareforespørgsel mellem butikker

**Fase**: 1 | **Dato**: 2026-12-07 | **Kilde**: Key Entities i [spec.md](./spec.md) og [research.md](./research.md)

Datalaget er MySQL 8 (source of truth, constitution 3.2). Tabel- og kolonnenavne følger R13
(`snake_case`, dansk uden æøå). Skemaet bliver til `db/schema.sql`.

## Oversigt

```text
butik 1───* kundeseddel 1───* varelinje 1───* svar *───1 butik
  │               │                │
  │               │                └── afsender_butik_id ──► butik
  │               └───* sms_besked
  └───* notifikation ──► kundeseddel / varelinje

import_koersel      (markør for den første import, R8)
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
| kode | VARCHAR(4) UNIQUE NOT NULL | `KBH`, `LY`, `HILL`, `RO`, `VE`, `AAL`, `AAR` (matcher fanenavnene) |
| navn | VARCHAR(50) NOT NULL | København, Lyngby, Hillerød, Roskilde, Vejle, Aalborg, Aarhus |
| sorteringsorden | TINYINT NOT NULL | Fast rækkefølge, når butikker vises i lister. Bruges ikke ved import, hvor "første ja fra venstre" følger fanens egen kolonnerækkefølge (FR-030c, research R8) |

### kundeseddel
| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK | |
| oprettende_butik_id | INT FK → butik NOT NULL | Fra sessionen, ikke fra request-body (FR-029) |
| initialer | VARCHAR(10) NULL | Påkrævet for nye (FR-005). NULL tilladt for historiske |
| kunde_navn | VARCHAR(100) NULL | Påkrævet for nye. Sættes til `NULL` ved anonymisering |
| kunde_telefon | VARCHAR(20) NULL | Påkrævet for nye, dansk nummer (8 cifre, evt. `+45`). `NULL` ved anonymisering |
| oprettet | DATETIME NOT NULL | Serverens tid. For historiske: datoen fra regnearket |
| frist | DATETIME NOT NULL | `oprettet + 5 døgn` (FR-025) |
| afsluttet | DATETIME NULL | Sættes, når alle varer er afgjort **og** de nødvendige SMS'er er sendt (FR-032) |
| anonymiseret | DATETIME NULL | Sættes af anonymiseringsjobbet |
| historisk | BOOLEAN NOT NULL DEFAULT 0 | 1 for importerede (FR-030a). Skrivebeskyttet |

### varelinje
| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK | |
| kundeseddel_id | INT FK → kundeseddel NOT NULL | |
| kategori | ENUM('loebesko','loebetoej','tilbehoer') NOT NULL | Vælges først (FR-006) |
| varenummer | VARCHAR(50) NULL | Påkrævet for nye (FR-007). Frit indtastet, intet katalog |
| varenavn | VARCHAR(150) NOT NULL | Påkrævet (FR-010a). Historiske uden navn får `''` |
| antal | SMALLINT NOT NULL DEFAULT 1 | ≥ 1 |
| bemaerkning | VARCHAR(500) NULL | Valgfri (fx link til loeberen.dk) |
| stoerrelse | VARCHAR(10) NULL | Løbetøj: `XS,S,M,L,XL` (FR-008). Løbesko: `US 4`–`US 15` i halve numre (FR-009). Tilbehør: NULL |
| koen | ENUM('herre','dame','unisex') NULL | Påkrævet for løbesko/løbetøj, NULL for tilbehør (FR-010b) |
| farve | VARCHAR(50) NULL | Valgfri for løbesko/løbetøj, NULL for tilbehør |
| note | VARCHAR(255) NULL | Kun tilbehør (FR-010) |
| status | ENUM('aaben','afventer_modtagelse','modtaget','ikke_tilgaengelig','udloebet') NOT NULL DEFAULT 'aaben' | Se tilstandsdiagram |
| afsender_butik_id | INT FK → butik NULL | Butikken, der svarede ja først (FR-014) |
| status_aendret | DATETIME NULL | Tidspunkt for seneste statusskift (bruges i nøgletal) |
| historisk | BOOLEAN NOT NULL DEFAULT 0 | Kopi af kundesedlens flag, så nøgletals-queries bliver enklere |

**Valideringsregler for nye varelinjer** (i `business/varelinjeValidering.js`, FR-011):
- `kategori`, `varenummer` og `varenavn` er påkrævet. `antal` er som standard 1 og skal være ≥ 1.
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

Historiske ja/nej fra regnearket gemmes også som `svar`-rækker (tidspunkt = kundesedlens dato), så nøgletal om
"sender mest" virker på samme måde for gamle og nye data.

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

Der oprettes aldrig notifikationer for historiske data (FR-030d).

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

### import_koersel
| Kolonne | Type | Regler |
|---|---|---|
| id | INT PK | |
| tidspunkt | DATETIME NOT NULL | |
| antal_raekker | INT NOT NULL | |
| filer | VARCHAR(255) NOT NULL | Fil og faner, fx `Vareudveksling.xlsx: KBH,LY,RO,Hill,VE,AAL,AAR` |

Findes der en række, springes importen over (R8).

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
- Hvert statusskift giver en `notifikation` til den oprettende butik (FR-017). Undtagelser er historiske
  data og `modtaget`, som butikken selv har udført.

## Afledte værdier (beregnes, gemmes ikke)

| Værdi | Regel |
|---|---|
| Forespørgslens status for andre butikker | `afsluttet`, hvis ingen varelinjer er `aaben`, ellers `aaben` (FR-016) |
| Klar til kunde-SMS | Alle varelinjer er afgjort, og der findes ingen sendt SMS af den relevante type |
| SMS-forløb | ≥ 1 `modtaget` → medarbejderen spørges (afhentning, standard eller redigeret), derefter automatisk `ikke_tilgaengelig`-SMS, hvis nogle varer mangler (FR-021, FR-022). 0 `modtaget` → automatisk `afslag`-SMS (FR-023) |
| Kundeseddel afsluttet | Alle varer afgjort og de nødvendige SMS'er sendt → `kundeseddel.afsluttet` sættes |

## Regler for import af historiske data (FR-030 til FR-031)

Kilde: `db/import/Vareudveksling.xlsx` (research R8). Overskriftsrækken findes pr. fane som den række,
der indeholder "Varenavn", og kolonnerne findes ud fra navnet, ikke placeringen.

| Felt i regnearket | Mål | Regel |
|---|---|---|
| Fanenavn | `kundeseddel.oprettende_butik_id` | `KBH`, `LY`, `Hill`, `RO`, `VE`, `AAL`, `AAR` → butik.kode (store og små bogstaver er ligegyldige) |
| Dato | `kundeseddel.oprettet` | Excel-dato eller tekst som `1/10-2026`. `frist = oprettet + 5 døgn`, `afsluttet = oprettet` |
| Butikskolonner | `butik.kode` | Navnene varierer: `AAR`/`Aar`, `LY`/`Ly`, `RO`/`Ro`/`ROS`, `VE`/`Ve`, `AAL`/`Aal`, `HI`/`HIL`/`Hill`, `KBH`/`Kbh` |
| Initialer, stylenr., varenavn, farve, størrelse, køn, antal, bemærkninger | varelinje | Manglende felter er tilladt |
| Størrelse | `varelinje.kategori` | Indeholder et tal (fx `10,5`, `8(41)`, `US 9,5`, `us 5 (Eu 36)`) → løbesko. `XS`–`XL` → løbetøj. Andet/tom → tilbehør |
| Ja/nej pr. butik | `svar` + `varelinje.status` | Første "ja" fra venstre i fanens egen kolonnerækkefølge → `modtaget` med den butik som afsender. Ellers `ikke_tilgaengelig` |

Én række i regnearket = én kundeseddel med én varelinje. Tomme rækker (uden varenavn, stylenr. og initialer) springes over. Andre svar end ja/nej (fx "Grøn og blå?") gemmes ikke som svar. Ingen SMS, notifikationer eller udløb (FR-030d).

## Anonymisering (FR-032, US16)

Når `kundeseddel.afsluttet < nu − 30 døgn` og `anonymiseret IS NULL`:
`kunde_navn = NULL`, `kunde_telefon = NULL`, `sms_besked.modtager = NULL`,
`sms_besked.tekst = '[anonymiseret]'` og `anonymiseret = nu`. Varelinjer, svar, statusser og
tidspunkter berøres ikke.

## Indekser (til nøgletal og oversigter)

- `kundeseddel (oprettet)`, `kundeseddel (oprettende_butik_id, oprettet)`
- `varelinje (status)`, `varelinje (kundeseddel_id)`, `varelinje (afsender_butik_id)`
- `notifikation (butik_id, laest)`
