// LOGIKLAG / business: validering af nye kundesedler
// T043 (US2): fælles felter. T049 (US3): kategoriregler. T059 (US4): mindst én vare, fejl pr. vare-nr.
// Samler ALLE manglende eller ugyldige felter i én ValideringsFejl (FR-011).
// Feltregler: data-model.md kundeseddel.* og varelinje.*.
const { ValideringsFejl } = require('./fejl');

const KATEGORIER = ['loebesko', 'loebetoej', 'tilbehoer'];
const KOEN = ['herre', 'dame', 'unisex', 'junior'];
// Dansk nummer er standard: 8 cifre. Med + foran kan der bruges en landekode (fx +46...), i alt 8-15 cifre.
const TELEFON = /^(\d{8}|\+\d{8,15})$/;
// FR-011a: stylenr har store bogstaver, tal, - og / (som i Løberens varesortiment, fx 1142-M10802HR)
const STYLENR = /^[A-Z0-9/-]+$/;
const KUN_BOGSTAVER = /^\p{L}+$/u;
const HAR_TAL = /\d/;

// FR-008: løbetøj XS-XL. FR-009: løbesko US 4 til US 15 i halve numre ("US 9,5")
const STOERRELSER_LOEBETOEJ = ['XS', 'S', 'M', 'L', 'XL'];
const STOERRELSER_LOEBESKO = [];
for (let n = 4; n <= 15; n += 0.5) STOERRELSER_LOEBESKO.push(`US ${String(n).replace('.', ',')}`);

const tekst = (vaerdi) => (typeof vaerdi === 'string' ? vaerdi.trim() : '');
const valgfriTekst = (vaerdi) => tekst(vaerdi) || null;
// Stylenr gemmes altid med store bogstaver, så 1142-m10802hr og 1142-M10802HR er samme vare
const rydStylenr = (vaerdi) => tekst(vaerdi).toUpperCase();

// Rydder op i input (trim, tomme valgfrie felter = null, antal = 1 som standard)
function normaliserVarelinje(v = {}) {
  return {
    kategori: tekst(v.kategori),
    stylenr: rydStylenr(v.stylenr),
    varenavn: tekst(v.varenavn).replace(/\s+/g, ' '), // ét mellemrum mellem ordene
    antal: v.antal === undefined || v.antal === null || v.antal === '' ? 1 : Number(v.antal),
    bemaerkning: valgfriTekst(v.bemaerkning),
    stoerrelse: valgfriTekst(v.stoerrelse),
    koen: valgfriTekst(v.koen),
    farve: valgfriTekst(v.farve),
    note: valgfriTekst(v.note),
  };
}

function normaliserKundeseddel(data = {}) {
  return {
    initialer: tekst(data.initialer).toUpperCase(), // initialer gemmes altid med store bogstaver
    kundeNavn: tekst(data.kundeNavn),
    kundeTelefon: tekst(data.kundeTelefon).replace(/\s/g, ''),
    varelinjer: Array.isArray(data.varelinjer) ? data.varelinjer.map(normaliserVarelinje) : [],
  };
}

// US3: kategori-specifikke felter (FR-008, FR-009, FR-010, FR-010b)
function validerKategoriFelter(v, fejl) {
  if (v.kategori === 'loebesko' || v.kategori === 'loebetoej') {
    const liste = v.kategori === 'loebesko' ? STOERRELSER_LOEBESKO : STOERRELSER_LOEBETOEJ;
    if (!v.stoerrelse) fejl('stoerrelse', 'Vælg en størrelse');
    else if (!liste.includes(v.stoerrelse)) {
      fejl(
        'stoerrelse',
        v.kategori === 'loebesko'
          ? 'Vælg en US-skostørrelse fra listen (US 4 til US 15)'
          : 'Vælg en størrelse fra listen (XS, S, M, L eller XL)'
      );
    }
    if (!v.koen) fejl('koen', 'Vælg køn (Herre, Dame, Unisex eller Junior)');
    else if (!KOEN.includes(v.koen)) fejl('koen', 'Køn skal være Herre, Dame, Unisex eller Junior');
    if (v.note) fejl('note', 'Note bruges kun til tilbehør');
  }
  if (v.kategori === 'tilbehoer') {
    if (v.stoerrelse) fejl('stoerrelse', 'Tilbehør har ingen størrelse. Brug note i stedet');
    if (v.koen) fejl('koen', 'Tilbehør har intet køn');
    if (v.farve) fejl('farve', 'Tilbehør har ingen farve. Brug note i stedet');
  }
}

function validerVarelinje(v, i, antalVarer, felter) {
  // US4: med flere varer står varens nummer foran beskeden
  const prefiks = antalVarer > 1 ? `Vare ${i + 1}: ` : '';
  const fejl = (navn, besked) => felter.push({ felt: `varelinjer[${i}].${navn}`, besked: prefiks + besked });

  if (!KATEGORIER.includes(v.kategori)) fejl('kategori', 'Vælg en kategori');
  if (!v.stylenr) fejl('stylenr', 'Stylenr skal udfyldes');
  else if (!STYLENR.test(v.stylenr)) fejl('stylenr', 'Stylenr må kun indeholde bogstaver, tal, - og /');
  if (!v.varenavn) fejl('varenavn', 'Varenavn skal udfyldes');
  if (!Number.isInteger(v.antal) || v.antal < 1) fejl('antal', 'Antal skal være et helt tal på mindst 1');
  validerKategoriFelter(v, fejl);
}

// Returnerer den normaliserede kundeseddel eller kaster ValideringsFejl
function validerKundeseddel(data) {
  const k = normaliserKundeseddel(data);
  const felter = [];

  if (!k.initialer) felter.push({ felt: 'initialer', besked: 'Dine initialer skal udfyldes' });
  else if (!KUN_BOGSTAVER.test(k.initialer)) {
    felter.push({ felt: 'initialer', besked: 'Initialer må kun indeholde bogstaver' });
  }
  if (!k.kundeNavn) felter.push({ felt: 'kundeNavn', besked: 'Kundens navn skal udfyldes' });
  else if (HAR_TAL.test(k.kundeNavn)) felter.push({ felt: 'kundeNavn', besked: 'Kundens navn må ikke indeholde tal' });
  if (!k.kundeTelefon) {
    felter.push({ felt: 'kundeTelefon', besked: 'Kundens telefonnummer skal udfyldes' });
  } else if (!TELEFON.test(k.kundeTelefon)) {
    felter.push({
      felt: 'kundeTelefon',
      besked: 'Telefonnummeret skal være 8 cifre, eller + og landekode efterfulgt af nummeret',
    });
  }

  // US4: en kundeseddel uden varer kan ikke gemmes
  if (k.varelinjer.length === 0) {
    felter.push({ felt: 'varelinjer', besked: 'Kundesedlen skal have mindst én vare' });
  }
  k.varelinjer.forEach((v, i) => validerVarelinje(v, i, k.varelinjer.length, felter));

  if (felter.length) throw new ValideringsFejl(felter, 'Kundesedlen kan ikke gemmes. Ret de markerede felter.');
  return k;
}

module.exports = { validerKundeseddel, rydStylenr, KATEGORIER, KOEN, STOERRELSER_LOEBETOEJ, STOERRELSER_LOEBESKO };
