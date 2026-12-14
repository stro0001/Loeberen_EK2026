// Test af US3 – Felter der passer til varens kategori (T052, US3 accept 1–5, FR-008 til FR-010b).
// Unit-test af business-laget: ingen database.
const {
  validerKundeseddel,
  STOERRELSER_LOEBETOEJ,
  STOERRELSER_LOEBESKO,
} = require('../../src/business/varelinjeValidering');

const kundeseddel = (vare) => ({
  initialer: 'MJ',
  kundeNavn: 'Mette',
  kundeTelefon: '12345678',
  varelinjer: [{ stylenr: '1', varenavn: 'Vare', ...vare }],
});

// Returnerer feltnavnene, der fejler (tom liste = gyldig)
function fejlFelter(vare) {
  try {
    validerKundeseddel(kundeseddel(vare));
    return [];
  } catch (fejl) {
    return fejl.felter.map((f) => f.felt.replace('varelinjer[0].', ''));
  }
}

describe('US3: Felter der passer til varens kategori', () => {
  test('accept 1: løbetøj kan kun have XS, S, M, L og XL', () => {
    expect(STOERRELSER_LOEBETOEJ).toEqual(['XS', 'S', 'M', 'L', 'XL']);
    for (const s of STOERRELSER_LOEBETOEJ) {
      expect(fejlFelter({ kategori: 'loebetoej', stoerrelse: s, koen: 'dame' })).toEqual([]);
    }
    expect(fejlFelter({ kategori: 'loebetoej', stoerrelse: 'XXL', koen: 'dame' })).toEqual(['stoerrelse']);
    expect(fejlFelter({ kategori: 'loebetoej', stoerrelse: 'US 9', koen: 'dame' })).toEqual(['stoerrelse']);
  });

  test('accept 2: løbesko kan kun have en US-skostørrelse (US 4 til US 15 i halve numre)', () => {
    expect(STOERRELSER_LOEBESKO[0]).toBe('US 4');
    expect(STOERRELSER_LOEBESKO).toContain('US 9,5');
    expect(STOERRELSER_LOEBESKO.at(-1)).toBe('US 15');
    expect(STOERRELSER_LOEBESKO).toHaveLength(23);
    expect(fejlFelter({ kategori: 'loebesko', stoerrelse: 'US 9,5', koen: 'herre' })).toEqual([]);
    expect(fejlFelter({ kategori: 'loebesko', stoerrelse: 'M', koen: 'herre' })).toEqual(['stoerrelse']);
    expect(fejlFelter({ kategori: 'loebesko', stoerrelse: 'US 16', koen: 'herre' })).toEqual(['stoerrelse']);
    expect(fejlFelter({ kategori: 'loebesko', koen: 'herre' })).toEqual(['stoerrelse']);
  });

  test('accept 3: løbesko og løbetøj kræver køn, farve er valgfri', () => {
    expect(fejlFelter({ kategori: 'loebesko', stoerrelse: 'US 9' })).toEqual(['koen']);
    expect(fejlFelter({ kategori: 'loebesko', stoerrelse: 'US 9', koen: 'boern' })).toEqual(['koen']);
    for (const koen of ['herre', 'dame', 'unisex', 'junior']) {
      expect(fejlFelter({ kategori: 'loebetoej', stoerrelse: 'M', koen })).toEqual([]);
    }
    expect(fejlFelter({ kategori: 'loebetoej', stoerrelse: 'M', koen: 'dame', farve: 'Blå' })).toEqual([]);
  });

  test('accept 4: tilbehør har hverken størrelse, køn eller farve, men en valgfri note', () => {
    expect(fejlFelter({ kategori: 'tilbehoer' })).toEqual([]);
    expect(fejlFelter({ kategori: 'tilbehoer', note: 'one size' })).toEqual([]);
    expect(fejlFelter({ kategori: 'tilbehoer', stoerrelse: 'M', koen: 'dame', farve: 'Rød' }).sort()).toEqual(
      ['farve', 'koen', 'stoerrelse']
    );
  });

  test('accept 5: en størrelse, der ikke passer til kategorien, afvises (fx efter skift af kategori)', () => {
    // Formularen nulstiller felterne ved skift. Backend afviser alligevel en forkert kombination.
    expect(fejlFelter({ kategori: 'tilbehoer', stoerrelse: 'US 9' })).toEqual(['stoerrelse']);
    expect(fejlFelter({ kategori: 'loebetoej', stoerrelse: 'M', koen: 'dame', note: 'x' })).toEqual(['note']);
  });

  test('fejlbeskederne er på dansk', () => {
    try {
      validerKundeseddel(kundeseddel({ kategori: 'loebesko' }));
    } catch (fejl) {
      expect(fejl.felter.map((f) => f.besked)).toEqual(['Vælg en størrelse', 'Vælg køn (Herre, Dame, Unisex eller Junior)']);
    }
  });

  // Inputregler fra frontend-redesignet: de gælder også, hvis nogen kalder API'et direkte
  test('stylenr må indeholde bogstaver, tal, - og / (FR-011a)', () => {
    for (const ok of ['4471023', '1142-M10802HR', '9999-MINDEPARK/STADI', '1142-m10802hr']) {
      expect(fejlFelter({ kategori: 'tilbehoer', stylenr: ok })).toEqual([]);
    }
    for (const forkert of ['1142 M108', '1142_M108', 'ÆØÅ-1', '1142.M108']) {
      expect(fejlFelter({ kategori: 'tilbehoer', stylenr: forkert })).toEqual(['stylenr']);
    }
  });

  test('stylenr gemmes med store bogstaver', () => {
    const k = validerKundeseddel(kundeseddel({ kategori: 'tilbehoer', stylenr: ' 1142-m10802hr ' }));
    expect(k.varelinjer[0].stylenr).toBe('1142-M10802HR');
  });
});

describe('Kunde, telefon og initialer', () => {
  const felterFor = (aendring) => {
    try {
      validerKundeseddel({ ...kundeseddel({ kategori: 'tilbehoer' }), ...aendring });
      return [];
    } catch (fejl) {
      return fejl.felter.map((f) => f.felt);
    }
  };

  test('kundens navn må ikke indeholde tal', () => {
    expect(felterFor({ kundeNavn: 'Mette 2' })).toEqual(['kundeNavn']);
    expect(felterFor({ kundeNavn: 'Mette Ærø-Ågård' })).toEqual([]);
  });

  test('telefon: dansk 8 cifre er standard, + og landekode er tilladt, bogstaver er ikke', () => {
    expect(felterFor({ kundeTelefon: '12345678' })).toEqual([]);
    expect(felterFor({ kundeTelefon: '+4512345678' })).toEqual([]);
    expect(felterFor({ kundeTelefon: '+46701234567' })).toEqual([]);
    expect(felterFor({ kundeTelefon: '1234567' })).toEqual(['kundeTelefon']);
    expect(felterFor({ kundeTelefon: '1234567a' })).toEqual(['kundeTelefon']);
    expect(felterFor({ kundeTelefon: '46701234567' })).toEqual(['kundeTelefon']);
  });

  test('initialer må kun være bogstaver og gemmes med store bogstaver', () => {
    expect(felterFor({ initialer: 'NL2' })).toEqual(['initialer']);
    expect(validerKundeseddel({ ...kundeseddel({ kategori: 'tilbehoer' }), initialer: 'nlø' }).initialer).toBe('NLØ');
  });
});
