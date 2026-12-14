# Løberen Forespørgselssystem Constitution

## 1. Sikkerheds- og git-regler

**1.1 Ingen commits uden tilladelse**
AI-agenten MUST NOT køre `git commit`, `git push` eller på anden måde sende ændringer til GitHub
uden eksplicit tilladelse og bekræftelse fra brugeren.

**1.2 Brugeren godkender**
Agenten må gerne foreslå ændringer, oprette og redigere filer lokalt og vise `git status` eller
`git diff`, men brugeren godkender og udfører altid commit.

## 2. Arbejdsflow: GitHub Spec Kit

**2.1 Fast rækkefølge**
Udviklingen MUST følge rækkefølgen i GitHub Spec Kit:

1. Constitution (regler og principper)
2. Specification (krav og specifikationer)
3. Plan (teknisk arkitektur og milepæle)
4. Tasks (konkrete opgaver)
5. Implementation (kode)
6. Converge (kontrol af kode mod spec, plan og tasks)

**2.2 Bagudrettet opdatering**
Opstår der undervejs nye krav eller ændrede arkitekturbeslutninger, MUST de tidligere spec-kit-filer
(fx `spec.md` og `plan.md`) opdateres med det samme, så hele kæden altid er synkroniseret.

## 3. Systemarkitektur og teknologistak

**3.1 Tre-lags arkitektur**

- **Præsentationslag (frontend):** brugerflade til indtastning og visning af data.
- **Logiklag (backend):** forretningslogik og REST API.
- **Datalag (database):** lagring af data.
- **Afhængighedsregel:** afhængigheder MUST kun pege nedad: frontend → backend → database.

**3.2 Datagrundlag og datastrøm**

- MySQL er primær database og systemets source of truth.
- **Startdata:** systemet starter med de 7 butikker og Løberens varesortiment (stylenr og varenavn),
  der er grundlaget for varekataloget. Der er ingen historiske kundesedler eller forespørgsler.
- **Ingen import fra Google Sheet:** Løberens nuværende Google Sheet bruges kun som forlæg for felter
  og arbejdsgang og importeres ikke.
- Ud over startdata kommer alle oprettelser og opdateringer fra brugernes indtastninger i frontend.

**3.3 API og dokumentation**

- Backend udstiller et veldefineret REST API, og data sendes som JSON.
- Swagger UI / OpenAPI MUST være koblet direkte på backend, så alle endpoints er dokumenterede,
  kan afprøves og stemmer overens med implementeringen.

**3.4 Infrastruktur og Docker**

- Alle dele (frontend, backend, MySQL og sms-simulator) MUST køre i Docker-containere.
- Hele systemet MUST kunne startes med én kommando: `docker compose up`.
- Miljøvariabler og secrets MUST ligge i `.env`, som ikke committes; repo'et indeholder kun
  `.env.example`.

**3.5 SMS via sms-simulator**
SMS sendes som rigtige HTTP-kald med JSON til en selvbygget `sms-simulator`-container, der opfører
sig som en rigtig SMS-udbyder og viser modtagne beskeder i en web-"telefon-indbakke". Adresse og
nøgle står i `.env`, så en rigtig udbyder kan sættes ind senere uden kodeændringer.

## 4. Kodekvalitet og konventioner

- Koden MUST være ren, modulær og testbar med klare ansvarsområder.
- Endpoints, databasemodeller og komponenter MUST følge faste navngivningskonventioner og de
  besluttede arkitekturvalg.
- Når agenten genererer kode, MUST den kort forklare, hvilket lag i 3-lags arkitekturen koden hører
  til, og hvilken opgave i `tasks.md` den løser.

## 5. User stories: CCC og INVEST

Alle user stories MUST følge de 3 C'er (CCC) og INVEST-kriterierne, som beskrevet i
`Metoder/Invest_CCC.png`.

**5.1 Card**
Hver user story MUST starte med én kort sætning i formatet:
*"Som [rolle] ønsker jeg [funktion], så [værdi]."*

**5.2 Conversation**
Afklaring (`/speckit-clarify`) MUST tage direkte udgangspunkt i de enkelte user stories og i
CCC- og INVEST-kriterierne. Spørgsmålene skal afdække, om hver story opfylder kriterierne, og
svarene skrives tilbage i den story, de handler om.

**5.3 Confirmation**
Hver user story MUST have acceptkriterier (Given/When/Then), der gør det entydigt at teste,
om story'en er færdig ("done").

**5.4 INVEST**
Hver user story MUST være:

- **Independent:** kan laves og testes uafhængigt af andre stories.
- **Negotiable:** beskriver behovet, ikke en låst løsning (fx ikke bestemte UI-elementer).
- **Valuable:** giver tydelig værdi for en bruger, udtrykt i Card-sætningens "så"-del.
- **Estimable:** har et estimat (fx story points), så størrelsen kan vurderes.
- **Small:** kan laves på kort tid. En story, der ikke kan, MUST deles op i mindre stories.
- **Testable:** kan testes via acceptkriterierne i 5.3.

**5.5 Dækning**
Alle funktionelle krav i `spec.md` MUST kunne føres tilbage til mindst én user story.

## Governance

Ændres reglerne, skrives det ind i dokumentet med et nyt versionsnummer:

- **Stor ændring** (en regel fjernes eller ændres, så den ikke passer med den gamle): første tal op
  (1.0.0 → 2.0.0).
- **Ny regel:** midterste tal op (1.0.0 → 1.1.0).
- **Kun en præcisering:** sidste tal op (1.0.0 → 1.0.1).

**Version**: 3.0.0 | **Ratified**: 2026-12-03 | **Last Amended**: 2026-12-14

**3.0.0 (2026-12-14)**: 3.2 ændret. Systemet starter ikke længere tomt: Løberens varesortiment
(1584 stylenr med varenavn) indlæses som grundlag for varekataloget, så hvert stylenr har ét entydigt
varenavn. Google Sheet importeres stadig ikke.

**2.0.0 (2026-12-07)**: 3.2 ændret. Initial seeding fra Google Sheets er fjernet, så systemet starter
tomt, og arket bruges kun som forlæg.
