# Kontrakt: sms-simulator

**Container**: `sms-simulator` | **Port**: 4000 | **Kilde**: constitution 3.5, [research.md](../research.md) R10

Simulatoren opfører sig som en rigtig SMS-udbyder. Backend kender kun `SMS_API_URL` og `SMS_API_KEY`
fra `.env`. Skiftes der til en rigtig udbyder, ændres kun de to variabler og `persistence/smsGateway.js`.

## POST /api/sms (bruges af backend)

**Headers**: `Content-Type: application/json`, `X-Api-Key: <SMS_API_KEY>`

**Body**
```json
{ "til": "+4512345678", "afsender": "Loeberen", "tekst": "Hej Mette. Din bestilling er klar …" }
```

| Felt | Regel |
|---|---|
| til | Påkrævet, 8 cifre (dansk, får `+45` foran) eller + og landekode (8–15 cifre) |
| afsender | Påkrævet, højst 11 tegn (som rigtige SMS-afsendernavne) |
| tekst | Påkrævet, 1–640 tegn |

**Svar**
| Status | Body | Hvornår |
|---|---|---|
| 201 | `{ "id": "sms_17", "modtaget": "2026-12-07T10:15:00Z" }` | OK |
| 400 | `{ "fejl": "Ugyldigt nummer" }` | Valideringsfejl |
| 401 | `{ "fejl": "Ugyldig API-nøgle" }` | Forkert eller manglende `X-Api-Key` |

## GET /api/sms

Returnerer alle modtagne beskeder (nyeste først). Bruges af indbakken og i integrationstests.

```json
[ { "id": "sms_17", "til": "+4512345678", "afsender": "Loeberen", "tekst": "…", "modtaget": "…" } ]
```

## GET / (telefon-indbakke)

En simpel side i stil med iPhone Beskeder:
- Venstre/øverst: en liste over telefonnumre med den seneste besked og tid.
- Når man klikker på et nummer, vises samtalen som grå bobler fra "Loeberen" med tidspunkt.
- Siden opdaterer sig selv hvert 5. sekund.
- Beskeder gemmes kun i hukommelsen og forsvinder ved genstart (det er en simulator).

## Fejlsimulering (til test af edge case)

Er `SMS_FEJL_RATE` sat (fx `0.5`), svarer simulatoren `503` på den andel af kaldene. Så kan
"SMS-afsendelsen fejler → prøv igen" afprøves.
