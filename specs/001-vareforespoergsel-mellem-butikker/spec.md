# Feature Specification: Vareforespørgsel mellem butikker

**Feature Branch**: `speckit-specify-invest`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Løberen forespørgselssystem: en platform der understøtter medarbejdere og ledelse i forbindelse med forsendelse af varer mellem butikker. Medarbejdere logger på med butik-login, opretter kundesedler med påkrævet varenummer, initialer og kategori (løbesko/løbetøj/tilbehør), og forespørgslen sendes automatisk til de andre butikker, som svarer ja/nej. Modtager-butikken markerer varen som modtaget og kunden får en SMS. Forespørgsler uden svar udløber efter 5 dage. Ledelsen har personligt login og ser nøgletal for hele kæden og pr. butik."

## Clarifications

### Session 2026-12-04

- Q: Hvilke data skal hentes fra Google Sheets ind i MySQL ved første opstart? → A: Kun historiske forespørgsler mellem butikker, dvs. de 7 butiksfaner (KBH, LY, Hill, RO, VE, AAL, AAR). Øvrige faner (fx "Lagervarer …") importeres ikke. *(Erstattet 2026-12-07: intet importeres, se Session 2026-12-07 (analyze).)*
- Q: Skal en varelinje have felterne fra Google Sheet (varenavn, farve, køn, antal)? → A: Ja, men kategorien vælges først, og felterne tilpasses kategorien: fælles felter er varenummer, varenavn, antal og bemærkning. Løbesko og løbetøj har derudover størrelse, køn og farve. Tilbehør har en fri note.
- Q: Hvad sker der med historiske rækker, der mangler stylenr., kategori eller kundeoplysninger? → A: Alle rækker importeres og markeres som historiske. Manglende felter er tilladt, kategorien udledes af størrelsen, og der sendes ingen SMS. *(Erstattet 2026-12-07: intet importeres.)*
- Q: Skal den oprettende butik kunne annullere en kundeseddel eller en vare? → A: Nej, ingen annullering i denne version.
- Q: Hvor længe må kundens navn og telefonnummer gemmes? → A: De anonymiseres automatisk 30 dage efter, at kundesedlen er afsluttet. Resten af data bevares til nøgletal.
- Q: Hvordan håndteres afhængigheder mellem user stories (INVEST: Independent)? → A: Hver story får en linje "Afhænger af", og den uafhængige test bruger forudindlæste testdata, så story'en kan testes alene.
- Q: Hvad er den største størrelse, en user story må have (INVEST: Small)? → A: Maks. 5 SP. Stories på 8 SP eller mere skal deles op.
- Q: Hvor mange butikker og varer vises i nøgletallene "sender mest", "modtager mest" og "mest efterspurgte varer" (INVEST: Testable)? → A: Alle 7 butikker sorteret efter antal. Top 10 for varer.
- Q: Skal muligheden for at rette SMS-teksten før afsendelse blive i US9, deles ud eller fjernes (INVEST: Small/Negotiable)? → A: Den bliver i US9 som nu (5 SP).
- Q: Er estimaterne i story points endelige, eller skal de estimeres igen (INVEST: Estimable)? → A: De justeres løbende under implementering.

### Session 2026-12-07 (plan)

- Q: Skal der være faste logins med rigtige passwords? → A: Nej. Systemet er en simulation: brugeren vælger rolle (en af de 7 butikker eller Ledelse) og skriver et vilkårligt navn og password. Login afvises kun, hvis rolle, navn eller password mangler. Rollen styrer adgangen.

### Session 2026-12-07 (analyze)

- Q: Skal de andre butikker kunne se en vare, som en butik har svaret ja til? → A: Nej. I Løberens nuværende ark kunne flere butikker svare ja, men det var en uskreven regel, at den første sendte varen. Derfor forsvinder en vare fra de andre butikkers oversigt, så snart én butik har svaret ja. Det gælder pr. vare: andre varer på samme kundeseddel kan stadig besvares. Varer, der er ikke tilgængelige eller udløbet, forsvinder også, og en forespørgsel uden åbne varer forsvinder helt.
- Q: Hvad viser nøgletallene for én butik, og hvordan afgrænses perioden? *(besluttet under implementering, kan ændres af gruppen)* → A: For én butik tæller forespørgsler, mest efterspurgte varer, statusfordeling og gennemsnitlig tid kun de kundesedler, butikken selv har oprettet. Forsendelser er de varer, butikken har sendt. "Sender mest" og "modtager mest" viser altid alle 7 butikker, og den valgte butik fremhæves, så den kan sammenlignes. Perioden afgrænses på kundesedlens oprettelsesdato, og både fra- og til-datoen tæller med.
- Q: Skal de historiske forespørgsler fra Løberens nuværende Google Sheet importeres? → A: Nej. Arket bruges kun som forlæg for, hvordan det nye system skal se ud (felter og arbejdsgang), og ligger i `Metoder/Vareudveksling.xlsx`. Systemet starter tomt. US15 og FR-030 til FR-031 udgår.

### Session 2026-12-08 (frontend-redesign)

- Q: Skal man skrive sit navn ved login? → A: Nej. Der logges ind som butik (eller Ledelse) med kun butik og adgangskode. Sessionens navn er butikkens navn (eller "Ledelse"). Erstatter navnedelen af afklaringen fra 2026-12-07 (plan).
- Q: Hvilke regler gælder for felterne på kundesedlen? → A: Kundens navn må ikke indeholde tal. Telefon er kun tal: 8 cifre (dansk) som standard, eller + og landekode. Varenummer er kun tal. Initialer er kun bogstaver og gemmes med store bogstaver.
- Q: Skal der være et køn til børn? → A: Ja, "Junior" tilføjes ved siden af Herre, Dame og Unisex.
- Q: Hvad skal standard-SMS'en sige? → A: "Hej {navn}. / Så er {varer} kommet hjem til dig. Klar til afhentning her i butikken. God dag. / Mvh Løberen {butik}".
- Q: Skal login stadig acceptere en vilkårlig adgangskode (fokusområde 9)? → A: Nej. Hver af de 7 butikker og Ledelse har sin egen adgangskode. Den gemmes kun som saltet hash (scrypt) i `.env`, aldrig i klartekst eller i git. Forkert adgangskode afvises med 401. Personlige brugere er stadig fravalgt, da butikkens medarbejdere deler kassen. Erstatter afklaringen om "vilkårlig adgangskode" fra 2026-12-07.
- Q: Hvordan vises mest efterspurgte varer og statusfordelingen hos ledelsen? → A: Top 5 i stedet for top 10, opgjort pr. varenummer og kategori uden varenavn, da varenavnet skrives forskelligt fra butik til butik (store og små bogstaver mv.). Statusfordelingen vises som cirkeldiagram over de afsluttede forløb: modtaget, udløbet og ikke tilgængelig. Ændret samme dag: varenavnet vises igen, da varekataloget (FR-011b) sikrer ét navn pr. varenummer.
- Q: Skal et varenummer altid have samme varenavn? → A: Ja. Første gang et varenummer bruges, skriver medarbejderen navnet, og det huskes, når kundesedlen sendes. Derefter slås nummeret op, mens det skrives, og navnet udfyldes og låses automatisk. Alle butikker må rette et forkert navn. Rettelsen gælder alle steder (også gamle kundesedler og nøgletal) og gemmes med butik og tidspunkt. Kategorien hører ikke til varenummeret. Skriver to butikker samme nye nummer samtidig, vinder den, der sender først.

### Session 2026-12-14 (varesortiment)

- Q: Hvad skal varenummeret hedde? → A: Stylenr, som i Løberens varesortiment. Det omdøbes overalt: skærm, API, database, kode og tests.
- Q: Hvilke tegn må et stylenr have? → A: Bogstaver, tal, - og / (fx 1142-M10802HR og 9999-MINDEPARK/STADI). Det gemmes med store bogstaver, så små bogstaver giver samme vare. Erstatter "Varenummer er kun tal" fra 2026-12-08.
- Q: Hvad er grundlaget for varekataloget? → A: Løberens varesortiment (1584 stylenr med varenavn, `Metoder/løberen-varesortiment.txt`). Det indlæses i databasen, så navnet kommer op af sig selv, når et stylenr skrives. De varenumre, gruppen selv havde skrevet ind under test, og alt andet testdata slettes.
- Q: Kan man gå fra varenavn til stylenr? → A: Ja. Mens varenavnet skrives, vises op til 20 forslag med navn og stylenr. Samme navn kan have flere stylenr (fx én pr. farve), så medarbejderen vælger det rigtige, og så udfyldes stylenr.
- Q: Må et stylenr, der ikke er i varesortimentet, stadig bruges? → A: Ja. Det gemmes med det indtastede navn, som før. Varesortimentet er kun grundlaget.
- Q: Må butikkerne rette navne fra varesortimentet? → A: Nej, de er låst. Kun navne på stylenr, som butikkerne selv har oprettet, kan rettes.
- Q: Kan man ændre i varenavnet, når en vare er valgt (fx hvis man valgte den forkerte)? → A: Ja. Navnet er ikke låst i feltet, men ændres det, ryddes stylenummeret, og der vises nye forslag. Så kan et stylenr aldrig sendes med et forkert navn. Varenavn står før stylenr på kundesedlen.

## User Scenarios & Testing *(mandatory)*

Alle user stories følger CCC og INVEST (constitution afsnit 5). Hver story har en **Card**-sætning,
et **estimat** i story points (Fibonacci: 1, 2, 3, 5, 8, hvor 1 er mindst; en story må højst
være 5 SP, og stories på 8 SP eller mere skal deles op), acceptkriterier
(**Confirmation**) og en uafhængig test. Afklaringer (**Conversation**) står under Clarifications og
skrives ind i den story, de handler om. Hver story angiver, hvilke stories den **afhænger af**.
Den uafhængige test bruger forudindlæste testdata i stedet for de stories, den afhænger af, så
hver story kan testes alene. Hvilke krav hver story dækker, står i
*Sporbarhed: krav → user stories* under Requirements.

### User Story 1 - Log på som butik (Priority: P1, Estimat: 2 SP)

**Card**: Som medarbejder i en butik ønsker jeg at logge på som min butik, så alt, hvad jeg
opretter og svarer, bliver registreret på min butik.

Medarbejderen vælger sin butik og skriver butikkens adgangskode. Hver butik har sin egen
adgangskode, og der er ingen personlige brugere. Med butiksrollen har man kun adgang til butiksfunktionerne.

**Why this priority**: Alle andre butiksfunktioner skal vide, hvilken butik brugeren er fra.

**Afhænger af**: Ingen.

**Independent Test**: Log på som hver af de syv butikker med butikkens adgangskode, og
kontrollér at systemet viser den rigtige butik, og at ledelsens nøgletal ikke kan åbnes.

**Acceptance Scenarios**:

1. **Given** Roskilde er valgt, og der er skrevet Roskildes adgangskode, **When**
   medarbejderen logger på, **Then** er de logget på som Roskilde og har adgang til kundesedler,
   forespørgsler, svar og modtagelse.
2. **Given** der ikke er valgt en butik, eller adgangskoden er tom, **When** der forsøges at
   logge på, **Then** afvises login med en besked om, hvad der mangler.
3. **Given** en medarbejder er logget på som butik, **When** de forsøger at åbne ledelsens nøgletal,
   **Then** nægtes adgangen.
4. **Given** Roskilde er valgt, og adgangskoden er forkert (fx en anden butiks), **When** der
   forsøges at logge på, **Then** afvises login med 401 "Forkert adgangskode", og der oprettes
   ingen session.

---

### User Story 2 - Opret kundeseddel og send forespørgsel (Priority: P1, Estimat: 5 SP)

**Card**: Som medarbejder ønsker jeg at oprette en kundeseddel for en vare, vi ikke har på lager, så
de andre butikker automatisk bliver spurgt, om de kan sende den.

Medarbejderen angiver kundens navn og telefonnummer, sine initialer og en vare. For varen vælges
først kategori (løbesko, løbetøj eller tilbehør), og derefter angives stylenr, varenavn, antal og
eventuelt en bemærkning. Når kundesedlen gemmes, oprettes en forespørgsel til alle andre butikker.

**Why this priority**: Uden kundesedler og forespørgsler findes der ingen data at svare på, ingen
SMS'er og ingen nøgletal. Det er kernen i systemet.

**Afhænger af**: US1.

**Independent Test**: Log på som én butik, opret en kundeseddel med én vare, og kontrollér at
forespørgslen vises som ny med en notifikation hos de seks andre butikker, men ikke hos den
oprettende.

**Acceptance Scenarios**:

1. **Given** en medarbejder er logget på som Roskilde, **When** de opretter en kundeseddel med
   kundens navn og telefonnummer, deres initialer og én vare med kategori, stylenr, varenavn og
   antal, **Then** gemmes kundesedlen, og en forespørgsel med notifikation vises hos Lyngby,
   Hillerød, København, Aarhus, Vejle og Aalborg, men ikke hos Roskilde.
2. **Given** medarbejderen ikke angiver antal, **When** kundesedlen gemmes, **Then** er antallet 1.
3. **Given** en vare mangler stylenr, varenavn eller kategori, eller kundesedlen mangler
   initialer, kundenavn eller telefonnummer, **When** medarbejderen forsøger at gemme, **Then**
   afvises kundesedlen med en tydelig besked om, hvad der mangler, og der sendes ingen forespørgsel.
4. **Given** en kundeseddel er gemt, **When** man ser på den, **Then** fremgår den oprettende butik,
   medarbejderens initialer og tidspunktet.

---

### User Story 3 - Felter der passer til varens kategori (Priority: P1, Estimat: 3 SP)

**Card**: Som medarbejder ønsker jeg, at jeg kun skal udfylde de felter, der passer til varens
kategori, så jeg hurtigt kan beskrive varen præcist og ikke kan vælge en størrelse, der ikke findes.

Løbesko og løbetøj har størrelse, køn og valgfri farve. Tilbehør har i stedet en fri note.

**Why this priority**: Uden størrelse og køn kan de andre butikker ikke finde den rigtige vare.

**Afhænger af**: US2.

**Independent Test**: Opret en vare i hver kategori, og kontrollér at kun de relevante felter vises,
og at kun gyldige størrelser kan vælges.

**Acceptance Scenarios**:

1. **Given** kategorien løbetøj er valgt, **When** størrelsen angives, **Then** kan der kun vælges
   mellem XS, S, M, L og XL.
2. **Given** kategorien løbesko er valgt, **When** størrelsen angives, **Then** kan der kun vælges en
   US-skostørrelse.
3. **Given** kategorien løbesko eller løbetøj er valgt, **When** varen udfyldes, **Then** skal køn
   vælges blandt Herre, Dame, Unisex og Junior, og farve kan angives valgfrit.
4. **Given** kategorien tilbehør er valgt, **When** varen udfyldes, **Then** vises hverken størrelse,
   køn eller farve, men en fri note (fx farve eller "one size").
5. **Given** en størrelse er valgt, **When** medarbejderen skifter kategori, **Then** nulstilles de
   kategori-specifikke felter.
6. **Given** stylenummeret findes i varekataloget (fx fra Løberens varesortiment), **When** medarbejderen
   skriver det, også med små bogstaver, **Then** udfyldes varenavnet automatisk. Ændrer medarbejderen
   bagefter navnet, ryddes stylenummeret, så et stylenr aldrig sendes med et forkert navn. Er nummeret nyt, skriver medarbejderen navnet, og det huskes, når kundesedlen sendes (FR-011b).
7. **Given** et varenavn er forkert på et stylenr, som en butik selv har oprettet, **When** en vilkårlig
   butik retter det, **Then** vises det rettede navn alle steder, stylenummeret bruges, også på gamle
   kundesedler, og det gemmes, hvilken butik der rettede og hvornår (FR-011b).
8. **Given** varenavnet kommer fra Løberens varesortiment, **When** en butik prøver at rette det,
   **Then** afvises rettelsen, og navnet er uændret (FR-011b).
9. **Given** medarbejderen skriver mindst 2 tegn af et varenavn, **When** der er varer i kataloget,
   der passer, **Then** vises op til 20 forslag med navn og stylenr, og et valg udfylder stylenummeret
   (FR-011b).

---

### User Story 4 - Flere varer på samme kundeseddel (Priority: P2, Estimat: 2 SP)

**Card**: Som medarbejder ønsker jeg at kunne tilføje flere varer til den samme kundeseddel, så en
kunde, der mangler flere ting, kun har én bestilling.

**Why this priority**: Sparer tid og samler kundens besked, men én vare pr. kundeseddel er nok til
den første brugbare version.

**Afhænger af**: US2.

**Independent Test**: Opret en kundeseddel med tre varer i forskellige kategorier, og kontrollér at
alle tre indgår i den samme forespørgsel hos de andre butikker.

**Acceptance Scenarios**:

1. **Given** en kunde ønsker flere varer, **When** medarbejderen tilføjer dem til samme kundeseddel
   og gemmer, **Then** indgår alle varerne i den samme forespørgsel, og hver vare har sin egen status.
2. **Given** alle varer er fjernet fra en kundeseddel, **When** medarbejderen forsøger at gemme,
   **Then** afvises kundesedlen.

---

### User Story 5 - Besvar en forespørgsel (Priority: P1, Estimat: 3 SP)

**Card**: Som medarbejder i en anden butik ønsker jeg hurtigt at kunne svare ja eller nej til hver
vare på en forespørgsel, så kunden får sin vare, og vi ikke spilder tid på varer, som en anden butik
allerede sender.

**Why this priority**: Uden svar bliver forespørgslen aldrig løst. Story 1, 2 og 5 udgør sammen den
mindste brugbare løsning.

**Afhænger af**: US1, US2.

**Independent Test**: Med en eksisterende forespørgsel på to varer svarer en butik ja til den ene,
og det kontrolleres, at netop den vare er forsvundet hos de øvrige butikker, mens den anden stadig
vises som åben.

**Acceptance Scenarios**:

1. **Given** en åben forespørgsel fra Roskilde med én vare, **When** Aarhus svarer "ja" med
   kommentaren "Sendes i morgen", **Then** forsvinder varen hos de andre butikker, og Aarhus står
   som afsender-butik.
2. **Given** en åben forespørgsel med vare A og B, **When** Aarhus svarer "ja" til A og "nej" til B,
   **Then** er A løst med Aarhus som afsender, mens B forbliver åben hos de butikker, der ikke har
   svaret på B.
3. **Given** Aarhus har svaret ja til vare A, **When** Vejle åbner sine indgående forespørgsler,
   **Then** vises vare A ikke, så Vejle hverken kan se eller besvare den, mens vare B stadig vises.
4. **Given** en medarbejder svarer på en vare, **When** de svarer, **Then** kræver svaret kun valget
   ja/nej, og en kommentar er valgfri.
5. **Given** en butik har svaret, **When** man ser på varen, **Then** fremgår hvilken butik der svarede
   hvad og hvornår.

---

### User Story 6 - Varen eller forespørgslen er afgjort (Priority: P2, Estimat: 2 SP)

**Card**: Som medarbejder ønsker jeg, at en vare straks bliver markeret som ikke tilgængelig, når
alle andre butikker har sagt nej, og at en forespørgsel lukkes, når alle varer er afgjort, så
oversigten kun viser det, der stadig kræver handling.

**Why this priority**: Holder oversigterne rene og gør det muligt at give kunden besked før fristen.

**Afhænger af**: US5.

**Independent Test**: Lad alle seks andre butikker svare nej til en vare, og kontrollér at varen
straks er "ikke tilgængelig".

**Acceptance Scenarios**:

1. **Given** en åben vare, **When** den sjette og sidste anden butik svarer "nej", **Then** markeres
   varen straks som "ikke tilgængelig" uden at vente på fristen.
2. **Given** en forespørgsel med to varer, **When** Vejle svarer "ja" til A og Aalborg svarer "ja" til
   B, **Then** er begge varer løst med hver sin afsender-butik, og hele forespørgslen forsvinder
   hos alle andre butikker.

---

### User Story 7 - Følg status på mine forespørgsler (Priority: P2, Estimat: 3 SP)

**Card**: Som medarbejder i den butik, der oprettede forespørgslen, ønsker jeg at få besked, når en
vare ændrer status, så jeg ved, hvad jeg venter på, og kan holde kunden orienteret.

**Why this priority**: Butikken skal vide, om en vare er på vej, før den kan tage imod den og give
kunden besked.

**Afhænger af**: US5.

**Independent Test**: Med en eksisterende forespørgsel svarer en anden butik ja til en vare, og det
kontrolleres, at den oprettende butik får en notifikation og ser varen som "afventer modtagelse".

**Acceptance Scenarios**:

1. **Given** en anden butik har svaret ja til en vare, **When** den oprettende butik åbner sin
   oversigt, **Then** har de fået en notifikation, og varen står som "afventer modtagelse" med
   afsender-butik og kommentar.
2. **Given** alle andre butikker har svaret nej til en vare, eller varen er udløbet, **When** den
   oprettende butik åbner sin oversigt, **Then** har de fået en notifikation, og varen står som
   "ikke tilgængelig" eller "udløbet".
3. **Given** en kundeseddel med flere varer, **When** oversigten vises, **Then** ses status for hver
   vare: åben, afventer modtagelse, modtaget, ikke tilgængelig eller udløbet.

---

### User Story 8 - Markér en vare som modtaget (Priority: P2, Estimat: 1 SP)

**Card**: Som medarbejder i den butik, der oprettede forespørgslen, ønsker jeg at markere en vare som
modtaget, når den ankommer, så det er registreret, at varen er klar til kunden.

**Why this priority**: Forudsætning for at kunden kan få besked om afhentning.

**Afhænger af**: US5.

**Independent Test**: Med en vare, der afventer modtagelse, markeres den som modtaget, og det
kontrolleres, at status skifter til "modtaget".

**Acceptance Scenarios**:

1. **Given** en vare afventer modtagelse, **When** medarbejderen markerer den som modtaget, **Then**
   skifter status til "modtaget".
2. **Given** en vare er åben eller ikke tilgængelig, **When** medarbejderen forsøger at markere den
   som modtaget, **Then** er det ikke muligt.

---

### User Story 9 - Kunden får besked om afhentning (Priority: P2, Estimat: 5 SP)

**Card**: Som kunde ønsker jeg at få en SMS, når mine varer er kommet til butikken, så jeg ved,
hvornår og hvor jeg kan hente dem.

Kunden får først besked, når alle varer på kundesedlen er afgjort (modtaget, ikke tilgængelige eller
udløbet). Før beskeden sendes, kan medarbejderen vælge at sende standardbeskeden automatisk eller at
rette teksten først.

**Why this priority**: Afslutter processen for kunden. Forudsætter at varer kan markeres modtaget.

**Afhænger af**: US8.

**Independent Test**: Med en kundeseddel, hvor alle varer er markeret modtaget, vælges at sende
standardbeskeden, og det kontrolleres, at kunden modtager én SMS med butik og varer.

**Acceptance Scenarios**:

1. **Given** en kundeseddel med to varer, der begge er modtaget, **When** medarbejderen vælger at
   sende standardbeskeden automatisk, **Then** sendes én SMS om, at bestillingen kan hentes, med
   butikkens navn og varerne.
2. **Given** medarbejderen vælger ikke at sende standardbeskeden automatisk, **When** SMS-udkastet
   vises, **Then** kan teksten rettes, og beskeden sendes først, når medarbejderen bekræfter.
3. **Given** en kundeseddel med en vare, der stadig er åben, **When** en anden vare markeres som
   modtaget, **Then** sendes der endnu ingen SMS.
4. **Given** en SMS er sendt, **When** man ser på kundesedlen, **Then** fremgår hvornår SMS'en blev
   sendt.

---

### User Story 10 - Kunden får besked om varer, der ikke kan skaffes (Priority: P2, Estimat: 3 SP)

**Card**: Som kunde ønsker jeg at få besked, hvis nogle af eller alle mine varer ikke kan skaffes,
så jeg ikke venter forgæves.

**Why this priority**: Kunden skal ikke vente på varer, der aldrig kommer.

**Afhænger af**: US6 (eller US11).

**Independent Test**: Med en kundeseddel, hvor alle varer er ikke tilgængelige, kontrolleres det,
at kunden automatisk modtager én afslags-SMS og ingen afhentnings-SMS.

**Acceptance Scenarios**:

1. **Given** en kundeseddel med vare A modtaget og vare B ikke tilgængelig, **When** afhentnings-SMS'en
   for A sendes, **Then** modtager kunden lige efter en SMS om, at vare B ikke er tilgængelig.
2. **Given** alle varer på en kundeseddel er ikke tilgængelige eller udløbet, **When** den sidste vare
   bliver afgjort, **Then** modtager kunden automatisk én SMS om, at varerne desværre ikke kan
   skaffes, og ingen afhentnings-SMS.

---

### User Story 11 - Automatisk udløb efter 5 dage (Priority: P2, Estimat: 3 SP)

**Card**: Som medarbejder ønsker jeg, at varer uden ja-svar automatisk udløber efter 5 dage, så
forespørgsler ikke hober sig op, og kunden ikke venter forgæves.

**Why this priority**: Rydder op i åbne forespørgsler. Ikke nødvendig for den første brugbare version.

**Afhænger af**: US2.

**Independent Test**: Opret en forespørgsel med én vare, lad 5 dage gå (eller simulér det) uden et
ja-svar, og kontrollér at varen bliver "udløbet", og at kunden får besked efter reglerne i Story 10.

**Acceptance Scenarios**:

1. **Given** en forespørgsel uden ja-svar er 5 dage gammel, **When** fristen passeres, **Then**
   markeres alle varer som udløbet hos alle butikker, og kunden modtager automatisk én SMS om, at
   varerne ikke kunne skaffes.
2. **Given** en forespørgsel med to varer, hvor kun A fik et ja-svar, **When** fristen passeres,
   **Then** udløber kun B.
3. **Given** en vare fik et ja-svar inden for 5 dage, **When** fristen passeres, **Then** udløber
   varen ikke.

---

### User Story 12 - Log på som ledelse (Priority: P3, Estimat: 2 SP)

**Card**: Som leder ønsker jeg at logge på med rollen Ledelse, så kun ledelsen har
adgang til kædens nøgletal.

Login som i US1: fanen Ledelse vælges, og der skrives ledelsens egen adgangskode.

**Why this priority**: Forudsætning for nøgletallene, men butikkerne kan arbejde uden.

**Afhænger af**: Ingen.

**Independent Test**: Log på med rollen Ledelse og ledelsens adgangskode, og kontrollér at
nøgletallene kan åbnes, og at butiksfunktionerne ikke kan.

**Acceptance Scenarios**:

1. **Given** rollen Ledelse er valgt, og der er skrevet en adgangskode, **When** lederen logger
   på, **Then** har de adgang til nøgletallene, og det fremgår, at de er logget på som Ledelse.
2. **Given** adgangskoden er tom, **When** der forsøges at logge på, **Then** afvises login.
3. **Given** adgangskoden er forkert, **When** der forsøges at logge på som Ledelse, **Then**
   afvises login med 401, og nøgletallene kan ikke åbnes.

---

### User Story 13 - Nøgletal for hele kæden (Priority: P3, Estimat: 5 SP)

**Card**: Som leder ønsker jeg at se nøgletal for hele kæden i en valgt periode, så jeg kan træffe
beslutninger om lager og fordeling af varer.

**Why this priority**: Giver ledelsen beslutningsgrundlag, men kræver at der findes data.

**Afhænger af**: US12.

**Independent Test**: Med et kendt sæt forespørgsler logges der på som leder, og det kontrolleres, at
tallene stemmer med de kendte data.

**Acceptance Scenarios**:

1. **Given** en leder er logget på, **When** de åbner nøgletallene, **Then** ser de antal
   forespørgsler, antal forsendelser, alle 7 butikker sorteret efter antal sendte varer, alle 7
   butikker sorteret efter antal modtagne varer, de 5 mest efterspurgte varer (pr. stylenr og
   kategori), fordelingen på status og den gennemsnitlige tid fra oprettelse til ja-svar.
2. **Given** en leder vælger en periode, **When** tallene vises, **Then** dækker de kun forespørgsler
   i den valgte periode.

---

### User Story 14 - Nøgletal for en enkelt butik (Priority: P3, Estimat: 2 SP)

**Card**: Som leder ønsker jeg at se de samme nøgletal for en enkelt butik, så jeg kan sammenligne
butikkerne og følge op på den enkelte butik.

**Why this priority**: Uddyber kædens nøgletal.

**Afhænger af**: US13.

**Independent Test**: Med kendte data vælges én butik, og det kontrolleres, at kun den butiks tal
vises.

**Acceptance Scenarios**:

1. **Given** en leder ser nøgletallene, **When** de vælger fx Vejle, **Then** ser de nøgletallene for
   Vejle alene, også inden for en valgt periode.

---

### User Story 15 - Udgået (2026-12-07)

De historiske forespørgsler fra Løberens nuværende Google Sheet importeres ikke (se Clarifications,
Session 2026-12-07 (analyze)). Arket bruges kun som forlæg for felter og arbejdsgang. Nummeret
genbruges ikke, så henvisningerne til US16 er uændrede.

---

### User Story 16 - Kundens persondata slettes efter brug (Priority: P3, Estimat: 2 SP)

**Card**: Som kunde ønsker jeg, at mit navn og telefonnummer ikke gemmes længere end nødvendigt, så
mine persondata er beskyttet.

**Why this priority**: Krav om databeskyttelse, men påvirker ikke de daglige arbejdsgange.

**Afhænger af**: US9, US10.

**Independent Test**: Med en kundeseddel, der blev afsluttet for mere end 30 dage siden, kontrolleres
det, at navn og telefonnummer er anonymiseret, mens varer og statusser er bevaret.

**Acceptance Scenarios**:

1. **Given** en kundeseddel blev afsluttet for 30 dage siden, **When** fristen passeres, **Then**
   anonymiseres kundens navn og telefonnummer samt modtagernummer og tekst i kundens SMS'er.
2. **Given** en kundeseddel er anonymiseret, **When** en leder ser nøgletallene, **Then** indgår
   kundesedlens varer, svar, statusser og tidspunkter uændret.
3. **Given** en kundeseddel ikke er afsluttet, **When** der er gået 30 dage, **Then** anonymiseres
   den ikke.

### Edge Cases

- To butikker svarer "ja" til samme vare næsten samtidig: kun det første ja accepteres, og den anden butik får besked om, at varen allerede sendes af en anden butik. Derefter forsvinder varen fra deres oversigt.
- Kundens telefonnummer er ugyldigt, eller SMS-afsendelsen fejler: medarbejderen får besked om, at SMS'en ikke blev sendt, og kan prøve igen. Varernes status ændres ikke af fejlen.
- Alle seks andre butikker svarer "nej" til en vare før de 5 dage: varen markeres straks som "ikke tilgængelig" og afventer ikke de 5 dage.
- En butik forsøger at svare på en udløbet vare: svaret afvises med en besked om, at varen er udløbet.
- En vare er svaret ja til, men en anden vare på samme kundeseddel er stadig åben: kunden får først besked, når alle varer er afgjort.
- En vare er svaret ja til, men kommer aldrig frem til modtager-butikken: kunden får ingen SMS, før varen er markeret "modtaget". Det er butikkens ansvar at følge op med afsender-butikken.
- En medarbejder skifter kategori efter at have valgt størrelse: de kategori-specifikke felter (størrelse, køn, farve eller note) nulstilles, så der ikke gemmes en størrelse, der ikke passer til kategorien.
- En kundeseddel uden varer: kan ikke gemmes.

## Requirements *(mandatory)*

### Functional Requirements

**Adgang og roller**

- **FR-001**: Systemet MUST have et login, hvor brugeren vælger en rolle blandt de syv butikker (Roskilde, Lyngby, Hillerød, København, Aarhus, Vejle og Aalborg) eller Ledelse og skriver rollens adgangskode. Hver rolle MUST have sin egen adgangskode. Login MUST afvises med 400, hvis rolle eller adgangskode mangler, og med 401, hvis adgangskoden er forkert eller ikke er sat op. Adgangskoder MUST kun gemmes som saltet hash (scrypt) i `.env`, aldrig i klartekst eller i git. Der findes ingen personlige brugere.
- **FR-002**: Sessionen MUST vise den valgte rolle: butikkens navn eller "Ledelse".
- **FR-003**: Butiksrollen MUST kun give adgang til butiksfunktioner (kundesedler, forespørgsler, svar og modtagelse). Ledelsesrollen MUST give adgang til nøgletal og ikke til butiksfunktioner.

**Kundeseddel**

- **FR-004**: Medarbejdere MUST kunne oprette en kundeseddel med kundens navn og telefonnummer samt én eller flere ønskede varer.
- **FR-005**: Medarbejderens initialer MUST være påkrævet på hver kundeseddel.
- **FR-006**: For hver vare MUST kategorien vælges først blandt: løbesko, løbetøj og tilbehør.
- **FR-007**: Stylenr MUST være påkrævet for hver vare.
- **FR-008**: Løbetøj MUST have en størrelse valgt fra en fast liste med XS, S, M, L og XL.
- **FR-009**: Løbesko MUST have en US-størrelse valgt fra en fast liste med US-skostørrelser.
- **FR-010**: Tilbehør MUST have et fritekstfelt til en note (fx farve eller "one size") i stedet for størrelse, køn og farve.
- **FR-010a**: Alle varer MUST have varenavn (påkrævet) og antal (påkrævet, standard 1) og MAY have en valgfri bemærkning (fx et link til varen på loeberen.dk).
- **FR-010b**: Løbesko og løbetøj MUST have køn valgt blandt Herre, Dame, Unisex og Junior og MAY have en valgfri farve.
- **FR-010c**: Formularen MUST kun vise de felter, der hører til den valgte kategori.
- **FR-011**: Systemet MUST afvise en kundeseddel, der mangler påkrævede felter, og vise hvad der mangler.
- **FR-011a**: Systemet MUST afvise et kundenavn med tal, et telefonnummer der ikke er 8 cifre eller + og landekode efterfulgt af nummeret (i alt 8–15 cifre), et stylenr med andet end bogstaver, tal, - og / og initialer med andet end bogstaver. Stylenr og initialer MUST gemmes med store bogstaver.
- **FR-011b**: Systemet MUST have ét varenavn pr. stylenr (varekatalog). Grundlaget MUST være Løberens varesortiment, og navne derfra MUST NOT kunne rettes. Findes stylenummeret i kataloget, MUST navnet udfyldes automatisk. Ændres navnet bagefter på kundesedlen, MUST stylenummeret ryddes, så et stylenr aldrig sendes med et andet navn end katalogets. Mens varenavnet skrives, MUST systemet foreslå op til 20 varer med navn og stylenr, og et valg MUST udfylde stylenummeret. Et nyt stylenr MUST gemmes med det indtastede navn, når kundesedlen sendes. Alle butikker MUST kunne rette navnet på et stylenr, der ikke kommer fra varesortimentet. Rettelsen MUST gælde alle steder, stylenummeret bruges, og systemet MUST gemme, hvilken butik der rettede og hvornår. Kategorien MUST NOT være bundet til stylenummeret.

**Forespørgsel og svar**

- **FR-012**: Når en kundeseddel gemmes, MUST systemet automatisk oprette en forespørgsel og sende en notifikation til alle andre butikker end den oprettende.
- **FR-013**: Andre butikker MUST kunne svare "ja" eller "nej" pr. vare på en forespørgsel og tilføje en valgfri kommentar.
- **FR-014**: Når en butik svarer "ja" til en vare, MUST varen forsvinde fra de andre butikkers oversigt, så de hverken kan se eller besvare den, og der MUST ikke kunne afgives flere ja-svar til den vare. Forskellige butikker kan sende hver deres vare fra samme kundeseddel.
- **FR-015**: Når alle andre butikker har svaret "nej" til en vare, MUST varen straks markeres som "ikke tilgængelig".
- **FR-016**: De andre butikker MUST kun se varer, der stadig er åbne. Når ingen varer på en forespørgsel er åbne (de er sendt, ikke tilgængelige eller udløbet), MUST hele forespørgslen forsvinde hos de andre butikker.

**Modtager-butikken**

- **FR-017**: Den oprettende butik MUST få en notifikation, når en vares status ændres (ja-svar, ikke tilgængelig, udløbet).
- **FR-018**: Den oprettende butik MUST kunne se status pr. vare: åben, afventer modtagelse, modtaget, ikke tilgængelig og udløbet.
- **FR-019**: Den oprettende butik MUST kunne markere en vare som "modtaget", når den afventer modtagelse.
- **FR-020**: Kunden MUST først få SMS, når alle varer på kundesedlen er afgjort, dvs. modtaget eller ikke tilgængelige/udløbet.
- **FR-021**: Er mindst én vare modtaget, MUST medarbejderen spørges, om standardbeskeden skal sendes automatisk. Ved ja sendes standardbeskeden om, at de modtagne varer kan hentes i butikken. Ved nej vises SMS-udkastet redigerbart og sendes først, når medarbejderen bekræfter.
- **FR-022**: Er nogle varer ikke tilgængelige, MUST der lige efter afhentnings-SMS'en sendes en SMS til kunden om, hvilke varer der ikke er tilgængelige.
- **FR-023**: Er ingen varer på kundesedlen tilgængelige, MUST kunden automatisk få én SMS om, at varerne desværre ikke kan skaffes, og ingen afhentnings-SMS.
- **FR-024**: Afhentnings-SMS'en MUST nævne den butik, hvor bestillingen kan hentes, og de varer der kan hentes.

**Udløb**

- **FR-025**: En vare uden ja-svar MUST automatisk markeres som udløbet (ikke tilgængelig) 5 dage efter forespørgslens oprettelse. Kunden får derefter besked efter FR-020 til FR-023.

**Ledelse og nøgletal**

- **FR-026**: Ledelsen MUST kunne se nøgletal for hele kæden: antal forespørgsler, antal forsendelser, alle 7 butikker sorteret efter antal sendte varer, alle 7 butikker sorteret efter antal modtagne varer, de 5 mest efterspurgte varer (pr. stylenr og kategori, med varenavnet fra varekataloget, FR-011b), fordeling på status samt gennemsnitlig tid fra oprettelse til ja-svar.
- **FR-027**: Ledelsen MUST kunne vælge en enkelt butik og se de samme nøgletal for den butik: forespørgsler, varer og tider for de kundesedler, butikken har oprettet, og forsendelser, butikken har sendt. Rangeringen af alle 7 butikker vises stadig, med den valgte butik fremhævet.
- **FR-028**: Ledelsen MUST kunne afgrænse nøgletallene til en tidsperiode. Perioden gælder kundesedlens oprettelsesdato, og både fra- og til-datoen tæller med.

**Historik**

- **FR-029**: Systemet MUST gemme hvem (butik og initialer) der oprettede kundesedlen, hvilke butikker der svarede hvad på hvilke varer og hvornår, og hvornår SMS'er blev sendt.

**Persondata**

- **FR-032**: Kundens navn og telefonnummer MUST anonymiseres automatisk 30 dage efter, at kundesedlen er afsluttet (alle varer afgjort og eventuelle SMS'er sendt). Varelinjer, svar, statusser og tidspunkter MUST bevares, så nøgletal og historik ikke påvirkes. SMS-beskedernes modtagernummer og tekst anonymiseres samtidig.

**Initial dataindlæsning**

- **FR-030 – FR-031**: Udgået (2026-12-07). Systemet starter uden data, og Løberens nuværende Google Sheet importeres ikke.

### Sporbarhed: krav → user stories

| Krav | User stories |
|------|--------------|
| FR-001 | US1 |
| FR-002 | US12 |
| FR-003 | US1, US12 |
| FR-004 | US2, US4 |
| FR-005, FR-006, FR-007, FR-010a, FR-012 | US2 |
| FR-008, FR-009, FR-010, FR-010b, FR-010c | US3 |
| FR-011 | US2, US3, US4 |
| FR-011a | US2 |
| FR-011b | US3 |
| FR-013, FR-014 | US5 |
| FR-015, FR-016 | US6 |
| FR-017, FR-018 | US7 |
| FR-019 | US8 |
| FR-020 | US9, US10 |
| FR-021, FR-024 | US9 |
| FR-022, FR-023 | US10 |
| FR-025 | US11 |
| FR-026, FR-028 | US13 |
| FR-027 | US14 |
| FR-029 | US2, US5, US9 |
| FR-032 | US16 |

### Key Entities

- **Butik**: En af de syv butikker. Kan vælges som rolle ved login. Kan være oprettende (modtager) eller afsender.
- **Session**: Den aktuelle bruger efter login: rolle (butik eller Ledelse) og det indtastede navn. Gemmes ikke som en fast bruger.
- **Kundeseddel**: Oprettet af en butik med kundens navn og telefonnummer, medarbejderens initialer og tidspunkt. Indeholder én eller flere varelinjer.
- **Vare**: Et stylenr og dets ene varenavn (varekatalog, FR-011b). Kommer fra Løberens varesortiment (navnet er låst) eller huskes første gang, en butik bruger nummeret (navnet kan rettes af alle butikker). Har hvilken butik der oprettede og senest rettede navnet.
- **Varelinje**: En ønsket vare på en kundeseddel: kategori, stylenr (navnet hentes fra Vare), antal og valgfri bemærkning. Løbesko og løbetøj har desuden størrelse (US-skostørrelse eller XS-XL), køn og valgfri farve. Tilbehør har i stedet en note. Har sin egen status (åben, afventer modtagelse, modtaget, ikke tilgængelig, udløbet) og eventuel afsender-butik.
- **Forespørgsel**: Kundesedlens rundsending til de andre butikker. Har oprettelsestidspunkt, udløbsfrist (5 dage) og samlet status (åben eller afsluttet), afledt af varelinjernes status.
- **Svar**: En butiks ja/nej på en bestemt varelinje med valgfri kommentar og tidspunkt.
- **Notifikation**: Besked til en butik om en ny forespørgsel eller en statusændring. Kan være læst eller ulæst.
- **SMS-besked**: Besked til kunden (afhentning, varer ikke tilgængelige eller ingen varer kan skaffes) med tekst, modtagernummer, tidspunkt og om den blev sendt.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En medarbejder kan oprette en kundeseddel med én vare på under 1 minut.
- **SC-002**: En medarbejder i en anden butik kan besvare en vare med ét valg (ja/nej), hvor en kommentar er valgfri.
- **SC-003**: En ny forespørgsel er synlig hos alle andre butikker inden for 1 minut efter oprettelse.
- **SC-004**: Når én butik har svaret ja til en vare, er varen forsvundet hos alle andre butikker inden for 1 minut.
- **SC-005**: 100 % af varer uden ja-svar efter 5 dage markeres som udløbet, og kunden får besked efter SMS-reglerne.
- **SC-009**: 100 % af kunder modtager de korrekte SMS'er efter udfaldet: én afhentnings-SMS (alle varer modtaget), afhentnings-SMS efterfulgt af SMS om ikke-tilgængelige varer (delvist), eller én afslags-SMS (ingen varer).
- **SC-006**: 100 % af kundesedler, der mangler stylenr eller initialer, bliver afvist.
- **SC-007**: En leder kan finde nøgletal for hele kæden og for en enkelt butik nøgletal på under 30 sekunder efter login.
- **SC-010**: 100 % af afsluttede kundesedler, der er ældre end 30 dage, har anonymiseret kundenavn og telefonnummer.
- **SC-008**: Nøgletallene stemmer 100 % overens med de registrerede forespørgsler for den valgte periode.

## Assumptions

- Kundens oplysninger på kundesedlen er navn og telefonnummer. Telefonnummeret er påkrævet, fordi kunden skal have SMS.
- Alle syv butikker er med fra start, og der oprettes ikke nye butikker via systemet i denne version.
- Login sker pr. rolle (butik eller Ledelse) med én adgangskode pr. rolle (afklaret 2026-12-08). Personlige brugere, glemt adgangskode og spærring efter mange forkerte forsøg er uden for denne version.
- Medarbejderen identificeres alene ved initialer på kundesedlen og ved svar.
- Notifikationer vises i systemet (fx et notifikationsikon/ulæste forespørgsler) og sendes ikke som e-mail eller SMS til butikkerne.
- US-skostørrelser dækker de almindelige løbeskostørrelser (fx US 4 til US 15 i halve numre).
- Fristen på 5 dage regnes som 5 kalenderdøgn fra oprettelsen.
- Et "nej"-svar kan ikke ændres til "ja" bagefter. Hvis det er nødvendigt, kan butikken skrive i kommentaren.
- Forsendelsen fysisk mellem butikkerne (pakning, fragt) håndteres uden for systemet. Systemet registrerer kun at en butik sender (ja) og at modtager-butikken har modtaget varen.
- Butikkerne oprettes ved opstart. Løberens nuværende Google Sheet (`Metoder/Vareudveksling.xlsx`) bruges som forlæg for felter og arbejdsgang, men importeres ikke. Systemet starter tomt, og nøgletallene dækker kun forespørgsler oprettet i systemet.
- Kundesedler og varer kan ikke annulleres i denne version. Fortryder kunden, får forespørgslen lov at løbe til den er afgjort eller udløbet, og butikkerne kan bruge kommentarfeltet.
- "Forsendelse" i nøgletal = en vare, som en butik har svaret ja til og derfor sender (varen har en afsender-butik).
- Estimaterne i story points er relative og justeres løbende under implementering. Ændres et estimat,
  opdateres story'en i spec'en (constitution 2.2), og en story, der når 8 SP, deles op.
