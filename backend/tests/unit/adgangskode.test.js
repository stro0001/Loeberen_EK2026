// Unit-test af hash og tjek af adgangskoder (fokusområde 9)
const { hashAdgangskode, adgangskodeErRigtig } = require('../../src/business/adgangskode');

describe('adgangskode', () => {
  test('rigtig kode godkendes, forkert afvises', () => {
    const hash = hashAdgangskode('loeb-abcd-efgh');
    expect(adgangskodeErRigtig('loeb-abcd-efgh', hash)).toBe(true);
    expect(adgangskodeErRigtig('loeb-abcd-efgX', hash)).toBe(false);
  });

  test('hashen indeholder ikke klarteksten, og samme kode giver forskellig hash (salt)', () => {
    const a = hashAdgangskode('hemmelig');
    expect(a).not.toContain('hemmelig');
    expect(a).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(hashAdgangskode('hemmelig')).not.toBe(a);
  });

  test.each([[null], [''], ['noget-andet'], ['scrypt:abc']])('ugyldig gemt værdi %p afvises', (gemt) => {
    expect(adgangskodeErRigtig('test', gemt)).toBe(false);
  });
});
