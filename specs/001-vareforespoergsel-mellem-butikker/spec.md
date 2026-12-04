# Feature Specification: Vareforespørgsel mellem butikker

**Feature Branch**: `speckit-specify`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Løberen forespørgselssystem: en platform der understøtter medarbejdere og ledelse i forbindelse med forsendelse af varer mellem butikker. Medarbejdere logger på med butik-login, opretter kundesedler med påkrævet varenummer, initialer og kategori (løbesko/løbetøj/tilbehør), og forespørgslen sendes automatisk til de andre butikker, som svarer ja/nej. Modtager-butikken markerer varen som modtaget og kunden får en SMS. Forespørgsler uden svar udløber efter 5 dage. Ledelsen har personligt login og ser nøgletal for hele kæden og pr. butik."

## Clarifications

### Session 2026-12-04

- Q: Hvilke data skal hentes fra Google Sheets ind i MySQL ved første opstart? → A: Kun historiske forespørgsler mellem butikker, dvs. de 7 butiksfaner (KBH, LY, Hill, RO, VE, AAL, AAR). Øvrige faner (fx "Lagervarer …") importeres ikke.
- Q: Skal en varelinje have felterne fra Google Sheet (varenavn, farve, køn, antal)? → A: Ja, men kategorien vælges først, og felterne tilpasses kategorien: fælles felter er varenummer, varenavn, antal og bemærkning. Løbesko og løbetøj har derudover størrelse, køn og farve. Tilbehør har en fri note.
- Q: Hvad sker der med historiske rækker, der mangler stylenr., kategori eller kundeoplysninger? → A: Alle rækker importeres og markeres som historiske. Manglende felter er tilladt, kategorien udledes af størrelsen, og der sendes ingen SMS.
- Q: Skal den oprettende butik kunne annullere en kundeseddel eller en vare? → A: Nej, ingen annullering i denne version.
- Q: Hvor længe må kundens navn og telefonnummer gemmes? → A: De anonymiseres automatisk 30 dage efter, at kundesedlen er afsluttet. Resten af data bevares til nøgletal.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Opret kundeseddel og send forespørgsel (Priority: P1)

En medarbejder i en butik har en kunde, der ønsker en vare, som butikken ikke har på lager. Medarbejderen logger på med butikkens login og opretter en kundeseddel med kundens oplysninger og én eller flere ønskede varer. For hver vare vælger medarbejderen først kategori (løbesko, løbetøj eller tilbehør), hvorefter formularen viser de felter, der passer til kategorien: varenummer, varenavn og antal for alle varer, størrelse, køn og farve for løbesko og løbetøj, og en fri note for tilbehør. Medarbejderen skriver sine initialer og gemmer. Forespørgslen sendes derefter automatisk til alle de andre butikker, som får en notifikation.

**Why this priority**: Uden kundesedler og forespørgsler findes der ingen data at svare på, ingen SMS'er og ingen nøgletal. Det er kernen i systemet.

**Independent Test**: Log på som én butik, opret en kundeseddel med en vare i hver kategori, og kontrollér at forespørgslen vises som ny i de seks andre butikkers oversigt med en notifikation.

**Acceptance Scenarios**:

1. **Given** en medarbejder er logget på som Roskilde, **When** de opretter en kundeseddel med kundens navn og telefonnummer, én vare i kategorien løbesko med varenummer og US-størrelse samt deres initialer, **Then** gemmes kundesedlen og en forespørgsel med notifikation vises hos Lyngby, Hillerød, København, Aarhus, Vejle og Aalborg, men ikke hos Roskilde.
2. **Given** medarbejderen har valgt kategorien løbetøj, **When** de skal angive størrelse, **Then** kan de kun vælge mellem XS, S, M, L og XL fra en fold-ud menu.
3. **Given** medarbejderen har valgt kategorien løbesko, **When** de skal angive størrelse, **Then** kan de vælge en US-skostørrelse fra en fold-ud menu.
4. **Given** medarbejderen har valgt kategorien tilbehør, **When** de udfylder varen, **Then** kan de skrive en fri note (fx farve) i stedet for at vælge en størrelse.
5. **Given** en vare mangler varenummer, eller kundesedlen mangler initialer, **When** medarbejderen forsøger at gemme, **Then** afvises kundesedlen med en tydelig besked om, hvad der mangler, og der sendes ingen forespørgsel.
6. **Given** en kunde ønsker flere varer, **When** medarbejderen tilføjer flere varer til samme kundeseddel, **Then** indgår alle varerne i den samme forespørgsel.

---

### User Story 2 - Andre butikker besvarer forespørgslen (Priority: P1)

En medarbejder i en anden butik ser en ny forespørgsel i sin oversigt. For hver vare på forespørgslen kan medarbejderen hurtigt svare "ja" (vi har varen og sender den) eller "nej" (vi har den ikke) og skrive en kommentar. Når én butik har svaret ja til en vare, markeres den vare som løst hos alle de andre butikker, så de ikke bruger tid på den. Er alle varer på forespørgslen afgjort, markeres hele forespørgslen som løst.

**Why this priority**: Uden svar fra de andre butikker bliver forespørgslen aldrig løst. Story 1 og 2 udgør sammen den mindste brugbare løsning.

**Independent Test**: Opret en forespørgsel med to varer fra én butik, svar "ja" til den ene vare fra en anden butik, og kontrollér at netop den vare vises som løst hos de øvrige fem butikker, mens den anden vare stadig er åben.

**Acceptance Scenarios**:

1. **Given** en åben forespørgsel fra Roskilde med én vare, **When** Aarhus svarer "ja" med kommentaren "Sendes i morgen", **Then** markeres varen som løst hos Lyngby, Hillerød, København, Vejle og Aalborg, og Aarhus står som afsender-butik for varen.
2. **Given** en åben forespørgsel med to varer (A og B), **When** Aarhus svarer "ja" til A og "nej" til B, **Then** er A løst med Aarhus som afsender, mens B forbliver åben hos de butikker, der ikke har svaret på B.
3. **Given** en åben forespørgsel med to varer, **When** Vejle svarer "ja" til A og Aalborg svarer "ja" til B, **Then** er begge varer løst med hver sin afsender-butik, og hele forespørgslen markeres som løst hos alle andre butikker.
4. **Given** en vare allerede er løst af en anden butik, **When** en medarbejder åbner forespørgslen, **Then** kan de se, at varen er løst, og de kan ikke længere svare "ja" til den.
5. **Given** en medarbejder svarer på en vare, **When** de svarer, **Then** kan de svare med ét klik pr. vare (ja/nej) og valgfrit tilføje en kommentar.

---

### User Story 3 - Modtager-butikken følger status og markerer varen som modtaget (Priority: P2)

Butikken, der oprettede forespørgslen, får en notifikation, når status på en vare ændrer sig. For hver vare kan de se, om den "afventer modtagelse" (en butik har sagt ja) eller er "ikke tilgængelig" (alle butikker har sagt nej, eller fristen er udløbet). Når en vare ankommer, klikker medarbejderen "modtaget" på varen.

Kunden får besked, når alle varer på kundesedlen er afgjort, dvs. enten modtaget i butikken eller ikke tilgængelige:
- **Alle varer modtaget:** én SMS om, at bestillingen kan hentes i butikken.
- **Nogle varer modtaget, andre ikke tilgængelige:** først en SMS om, at de modtagne varer kan hentes, og lige efter en SMS om, at de øvrige varer ikke er tilgængelige.
- **Ingen varer kan skaffes:** kun én SMS om, at varerne desværre ikke kan skaffes. Den sendes automatisk.

Før afhentnings-SMS'en sendes, spørger systemet "Vil du sende automatisk SMS til kunden?". Ved "ja" sendes standardbeskeden. Ved "nej" vises SMS-udkastet, som medarbejderen kan rette i og derefter sende. Beskeden om ikke-tilgængelige varer sendes lige efter afhentnings-SMS'en.

**Why this priority**: Gør processen færdig og giver kunden besked. Forudsætter at Story 1 og 2 virker.

**Independent Test**: Med en kundeseddel på to varer, hvor en anden butik har svaret ja til den ene og alle har svaret nej til den anden, logges der på som modtager-butikken, "modtaget" klikkes på den første vare, og det kontrolleres at kunden modtager afhentnings-SMS'en efterfulgt af SMS'en om den ikke-tilgængelige vare.

**Acceptance Scenarios**:

1. **Given** en anden butik har svaret ja til en vare, **When** modtager-butikken åbner sin oversigt, **Then** har de fået en notifikation, og varen står som "afventer modtagelse" med afsender-butik og kommentar.
2. **Given** alle andre butikker har svaret nej til en vare, **When** modtager-butikken åbner sin oversigt, **Then** har de fået en notifikation, og varen står som "ikke tilgængelig".
3. **Given** en kundeseddel med to varer, som begge afventer modtagelse, **When** medarbejderen har klikket "modtaget" på begge varer og vælger "ja" til automatisk SMS, **Then** sendes én SMS til kunden om, at bestillingen kan hentes i butikken.
4. **Given** en kundeseddel med vare A modtaget og vare B ikke tilgængelig, **When** medarbejderen bekræfter afhentnings-SMS'en, **Then** modtager kunden først en SMS om, at vare A kan hentes, og lige efter en SMS om, at vare B ikke er tilgængelig.
5. **Given** alle varer på en kundeseddel er ikke tilgængelige, **When** den sidste vare bliver afgjort, **Then** modtager kunden automatisk én SMS om, at varerne desværre ikke kan skaffes.
6. **Given** medarbejderen vælger "nej" til automatisk SMS, **When** SMS-udkastet vises, **Then** kan de rette i teksten, og beskeden sendes først, når de trykker send.
7. **Given** en kundeseddel med en vare, der stadig er åben, **When** medarbejderen klikker "modtaget" på en anden vare, **Then** sendes der endnu ingen SMS, før alle varer er afgjort.

---

### User Story 4 - Automatisk udløb efter 5 dage (Priority: P2)

Hvis ingen butik har svaret ja til en vare inden for 5 dage, markeres varen automatisk som udløbet og dermed ikke tilgængelig. Kunden får besked efter de samme regler som i Story 3. Hvis ingen af varerne kan skaffes, får kunden automatisk én SMS om det.

**Why this priority**: Sikrer at kunder ikke venter forgæves, og at åbne forespørgsler ikke hober sig op. Ikke nødvendig for den første brugbare version.

**Independent Test**: Opret en forespørgsel med én vare, lad 5 dage gå (eller simulér det) uden et ja-svar, og kontrollér at varen bliver "udløbet", og at kunden modtager SMS'en om, at varen ikke kan skaffes.

**Acceptance Scenarios**:

1. **Given** en forespørgsel, hvor ingen varer har fået et ja-svar, er 5 dage gammel, **When** fristen passeres, **Then** markeres alle varer som udløbet hos alle butikker, og kunden modtager automatisk én SMS om, at varerne ikke kunne skaffes.
2. **Given** en forespørgsel med to varer, hvor kun vare A fik et ja-svar, **When** fristen passeres, **Then** udløber kun vare B, og kunden får SMS'en om, at vare B ikke er tilgængelig, lige efter afhentnings-SMS'en for vare A.
3. **Given** en vare fik et ja-svar inden for 5 dage, **When** fristen passeres, **Then** udløber varen ikke.

---

### User Story 5 - Ledelsen ser nøgletal (Priority: P3)

En leder logger på med sit personlige login og ser en oversigt med nøgletal for hele kæden: antal forespørgsler og forsendelser, hvilke butikker der sender mest, hvilke der modtager mest, hvilke varer der oftest bliver efterspurgt, samt andelen af forespørgsler der bliver løst eller udløber. Lederen kan vælge en enkelt butik og se de samme tal for den butik.

**Why this priority**: Giver ledelsen beslutningsgrundlag, men kræver at der allerede findes data fra Story 1-4.

**Independent Test**: Med et sæt kendte forespørgsler logges der på som leder, og det kontrolleres at tallene for kæden og for en valgt butik stemmer med de kendte data.

**Acceptance Scenarios**:

1. **Given** en leder er logget på, **When** de åbner oversigten, **Then** ser de antal forespørgsler, antal forsendelser, top-afsender-butikker, top-modtager-butikker, mest efterspurgte varer og fordelingen af status (åben, afventer modtagelse, modtaget, ikke tilgængelig, udløbet).
2. **Given** en leder er på oversigten, **When** de vælger fx Vejle, **Then** ser de nøgletallene for Vejle alene.
3. **Given** en leder vælger en periode, **When** tallene vises, **Then** dækker de kun forespørgsler i den valgte periode.
4. **Given** en bruger er logget på med et butik-login, **When** de forsøger at åbne ledelsens oversigt, **Then** nægtes adgangen.

---

### Edge Cases

- To butikker svarer "ja" til samme vare næsten samtidig: kun det første ja accepteres, og den anden butik får besked om, at varen allerede er løst.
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

- **FR-001**: Systemet MUST have ét login pr. butik for de syv butikker: Roskilde, Lyngby, Hillerød, København, Aarhus, Vejle og Aalborg.
- **FR-002**: Systemet MUST have personlige logins for ledelsen.
- **FR-003**: Butik-logins MUST kun give adgang til butiksfunktioner (kundesedler, forespørgsler, svar og modtagelse). Ledelses-logins MUST give adgang til nøgletal.

**Kundeseddel**

- **FR-004**: Medarbejdere MUST kunne oprette en kundeseddel med kundens navn og telefonnummer samt én eller flere ønskede varer.
- **FR-005**: Medarbejderens initialer MUST være påkrævet på hver kundeseddel.
- **FR-006**: For hver vare MUST kategorien vælges først blandt: løbesko, løbetøj og tilbehør.
- **FR-007**: Varenummer MUST være påkrævet for hver vare.
- **FR-008**: Løbetøj MUST have en størrelse valgt fra en fold-ud menu med XS, S, M, L og XL.
- **FR-009**: Løbesko MUST have en US-størrelse valgt fra en fold-ud menu med US-skostørrelser.
- **FR-010**: Tilbehør MUST have et fritekstfelt til en note (fx farve eller "one size") i stedet for størrelse, køn og farve.
- **FR-010a**: Alle varer MUST have varenavn (påkrævet) og antal (påkrævet, standard 1) og MAY have en valgfri bemærkning (fx et link til varen på loeberen.dk).
- **FR-010b**: Løbesko og løbetøj MUST have køn valgt blandt Herre, Dame og Unisex og MAY have en valgfri farve.
- **FR-010c**: Formularen MUST kun vise de felter, der hører til den valgte kategori.
- **FR-011**: Systemet MUST afvise en kundeseddel, der mangler påkrævede felter, og vise hvad der mangler.

**Forespørgsel og svar**

- **FR-012**: Når en kundeseddel gemmes, MUST systemet automatisk oprette en forespørgsel og sende en notifikation til alle andre butikker end den oprettende.
- **FR-013**: Andre butikker MUST kunne svare "ja" eller "nej" pr. vare på en forespørgsel og tilføje en valgfri kommentar.
- **FR-014**: Når en butik svarer "ja" til en vare, MUST varen markeres som løst hos alle andre butikker, og der MUST ikke kunne afgives flere ja-svar til den vare. Forskellige butikker kan sende hver deres vare fra samme kundeseddel.
- **FR-015**: Når alle andre butikker har svaret "nej" til en vare, MUST varen straks markeres som "ikke tilgængelig".
- **FR-016**: Når alle varer på en forespørgsel er afgjort (løst eller ikke tilgængelige), MUST hele forespørgslen markeres som afsluttet hos de andre butikker.

**Modtager-butikken**

- **FR-017**: Den oprettende butik MUST få en notifikation, når en vares status ændres (ja-svar, ikke tilgængelig, udløbet).
- **FR-018**: Den oprettende butik MUST kunne se status pr. vare: åben, afventer modtagelse, modtaget, ikke tilgængelig og udløbet.
- **FR-019**: Den oprettende butik MUST kunne markere en vare som "modtaget", når den afventer modtagelse.
- **FR-020**: Kunden MUST først få SMS, når alle varer på kundesedlen er afgjort, dvs. modtaget eller ikke tilgængelige/udløbet.
- **FR-021**: Er mindst én vare modtaget, MUST systemet spørge "Vil du sende automatisk SMS til kunden?". Ved "ja" sendes standardbeskeden om, at de modtagne varer kan hentes i butikken. Ved "nej" vises SMS-udkastet redigerbart og sendes først, når medarbejderen bekræfter.
- **FR-022**: Er nogle varer ikke tilgængelige, MUST der lige efter afhentnings-SMS'en sendes en SMS til kunden om, hvilke varer der ikke er tilgængelige.
- **FR-023**: Er ingen varer på kundesedlen tilgængelige, MUST kunden automatisk få én SMS om, at varerne desværre ikke kan skaffes, og ingen afhentnings-SMS.
- **FR-024**: Afhentnings-SMS'en MUST nævne den butik, hvor bestillingen kan hentes, og de varer der kan hentes.

**Udløb**

- **FR-025**: En vare uden ja-svar MUST automatisk markeres som udløbet (ikke tilgængelig) 5 dage efter forespørgslens oprettelse. Kunden får derefter besked efter FR-020 til FR-023.

**Ledelse og nøgletal**

- **FR-026**: Ledelsen MUST kunne se nøgletal for hele kæden: antal forespørgsler, antal forsendelser, hvilke butikker der sender mest, hvilke der modtager mest, mest efterspurgte varer (pr. varenummer og kategori), fordeling på status samt gennemsnitlig tid fra oprettelse til ja-svar.
- **FR-027**: Ledelsen MUST kunne vælge en enkelt butik og se de samme nøgletal for den butik.
- **FR-028**: Ledelsen MUST kunne afgrænse nøgletallene til en tidsperiode.

**Historik**

- **FR-029**: Systemet MUST gemme hvem (butik og initialer) der oprettede kundesedlen, hvilke butikker der svarede hvad på hvilke varer og hvornår, og hvornår SMS'er blev sendt.

**Persondata**

- **FR-032**: Kundens navn og telefonnummer MUST anonymiseres automatisk 30 dage efter, at kundesedlen er afsluttet (alle varer afgjort og eventuelle SMS'er sendt). Varelinjer, svar, statusser og tidspunkter MUST bevares, så nøgletal og historik ikke påvirkes. SMS-beskedernes modtagernummer og tekst anonymiseres samtidig.

**Initial dataindlæsning**

- **FR-030**: Ved første opstart MUST systemet importere de historiske forespørgsler fra de 7 butiksfaner i Google Sheets (KBH, LY, Hill, RO, VE, AAL, AAR) til databasen. Fanens navn angiver den oprettende butik, og hver række er én varelinje med dato, initialer, stylenr., varenavn, farve, størrelse, køn, antal, ja/nej-svar pr. butik og bemærkninger. Andre faner (fx "Lagervarer Aarhus") MUST ikke importeres.
- **FR-030a**: Importerede rækker MUST markeres som historiske og MUST ikke valideres efter reglerne for nye kundesedler (FR-005 til FR-011). Stylenr., kundens navn og telefonnummer MAY mangle.
- **FR-030b**: Kategorien for en historisk række MUST udledes af størrelsen: et tal (fx 10,5 eller 8(41)) giver løbesko, XS/S/M/L/XL giver løbetøj, og alt andet (fx "one size", "-" eller tom) giver tilbehør.
- **FR-030c**: Status for en historisk række MUST udledes af svarene: findes der et "ja", er varen modtaget med den første butik (fra venstre) med "ja" som afsender. Ellers er varen ikke tilgængelig. Svar MUST læses uden at skelne mellem store og små bogstaver ("Ja"/"ja", "Nej"/"nej").
- **FR-030d**: Der MUST aldrig sendes SMS, oprettes notifikationer eller køres udløb for historiske rækker.
- **FR-031**: Importerede historiske forespørgsler MUST indgå i ledelsens nøgletal på lige fod med nye forespørgsler.

### Key Entities

- **Butik**: En af de syv butikker. Har et butik-login. Kan være oprettende (modtager) eller afsender.
- **Leder**: En person i ledelsen med personligt login og adgang til nøgletal.
- **Kundeseddel**: Oprettet af en butik med kundens navn og telefonnummer, medarbejderens initialer og tidspunkt. Indeholder én eller flere varelinjer.
- **Varelinje**: En ønsket vare på en kundeseddel: kategori, varenummer, varenavn, antal og valgfri bemærkning. Løbesko og løbetøj har desuden størrelse (US-skostørrelse eller XS-XL), køn og valgfri farve. Tilbehør har i stedet en note. Har sin egen status (åben, afventer modtagelse, modtaget, ikke tilgængelig, udløbet) og eventuel afsender-butik.
- **Forespørgsel**: Kundesedlens rundsending til de andre butikker. Har oprettelsestidspunkt, udløbsfrist (5 dage) og samlet status (åben eller afsluttet), afledt af varelinjernes status.
- **Historisk markering**: Kundesedler og varelinjer importeret fra Google Sheets er markeret som historiske, er skrivebeskyttede og indgår kun i nøgletal og historik.
- **Svar**: En butiks ja/nej på en bestemt varelinje med valgfri kommentar og tidspunkt.
- **Notifikation**: Besked til en butik om en ny forespørgsel eller en statusændring. Kan være læst eller ulæst.
- **SMS-besked**: Besked til kunden (afhentning, varer ikke tilgængelige eller ingen varer kan skaffes) med tekst, modtagernummer, tidspunkt og om den blev sendt.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En medarbejder kan oprette en kundeseddel med én vare på under 1 minut.
- **SC-002**: En medarbejder i en anden butik kan besvare en vare med ét klik (ja/nej) plus en valgfri kommentar.
- **SC-003**: En ny forespørgsel er synlig hos alle andre butikker inden for 1 minut efter oprettelse.
- **SC-004**: Når én butik har svaret ja til en vare, er varen markeret som løst hos alle andre butikker inden for 1 minut.
- **SC-005**: 100 % af varer uden ja-svar efter 5 dage markeres som udløbet, og kunden får besked efter SMS-reglerne.
- **SC-009**: 100 % af kunder modtager de korrekte SMS'er efter udfaldet: én afhentnings-SMS (alle varer modtaget), afhentnings-SMS efterfulgt af SMS om ikke-tilgængelige varer (delvist), eller én afslags-SMS (ingen varer).
- **SC-006**: 100 % af kundesedler, der mangler varenummer eller initialer, bliver afvist.
- **SC-007**: En leder kan finde nøgletal for hele kæden og for en enkelt butik nøgletal på under 30 sekunder efter login.
- **SC-010**: 100 % af afsluttede kundesedler, der er ældre end 30 dage, har anonymiseret kundenavn og telefonnummer.
- **SC-008**: Nøgletallene stemmer 100 % overens med de registrerede forespørgsler for den valgte periode.

## Assumptions

- Kundens oplysninger på kundesedlen er navn og telefonnummer. Telefonnummeret er påkrævet, fordi kunden skal have SMS.
- Alle syv butikker er med fra start, og der oprettes ikke nye butikker via systemet i denne version.
- Ledelsens logins oprettes på forhånd (fx ved opstart) og administreres ikke via en brugerflade i denne version.
- Medarbejdere i samme butik deler butikkens login. Medarbejderen identificeres alene ved initialer på kundesedlen og ved svar.
- Notifikationer vises i systemet (fx et notifikationsikon/ulæste forespørgsler) og sendes ikke som e-mail eller SMS til butikkerne.
- US-skostørrelser dækker de almindelige løbeskostørrelser (fx US 4 til US 15 i halve numre).
- Fristen på 5 dage regnes som 5 kalenderdøgn fra oprettelsen.
- Et "nej"-svar kan ikke ændres til "ja" bagefter. Hvis det er nødvendigt, kan butikken skrive i kommentaren.
- Forsendelsen fysisk mellem butikkerne (pakning, fragt) håndteres uden for systemet. Systemet registrerer kun at en butik sender (ja) og at modtager-butikken har modtaget varen.
- Butikker og ledelseslogins oprettes ved opstart og hentes ikke fra Google Sheets. Google Sheets bruges kun til historiske forespørgsler.
- Kundesedler og varer kan ikke annulleres i denne version. Fortryder kunden, får forespørgslen lov at løbe til den er afgjort eller udløbet, og butikkerne kan bruge kommentarfeltet.
- "Forsendelse" i nøgletal = en forespørgsel, som en butik har svaret ja til.
