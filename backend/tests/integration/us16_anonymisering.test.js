// Test af US16 – Kundens persondata slettes efter brug (T110, US16 accept 1–3, FR-032, SC-010).
// Seed us16: kundeseddel 1 afsluttet for 31 døgn siden, 2 for 10 døgn siden, 3 ikke afsluttet.
const anonymiseringService = require('../../src/business/anonymiseringService');
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');
const { query } = require('../../src/persistence/db');

const NU = new Date('2026-12-07T10:00:00Z');

beforeEach(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us16_afsluttet_gammel.sql');
});
afterAll(() => testDb.luk());

const kundesedler = async () =>
  Object.fromEntries((await query('SELECT * FROM kundeseddel ORDER BY id')).map((k) => [k.id, k]));

describe('US16: Kundens persondata slettes efter brug', () => {
  test('accept 1: navn, telefon og SMS\'ernes modtager og tekst anonymiseres efter 30 dage', async () => {
    const resultat = await anonymiseringService.koer(NU);
    expect(resultat.antalAnonymiseret).toBe(1);

    const k = (await kundesedler())[1];
    expect(k.kunde_navn).toBeNull();
    expect(k.kunde_telefon).toBeNull();
    expect(k.anonymiseret).not.toBeNull();

    const [sms] = await query('SELECT * FROM sms_besked WHERE kundeseddel_id = 1');
    expect(sms.modtager).toBeNull();
    expect(sms.tekst).toBe('[anonymiseret]');
  });

  test('accept 2: nøgletallene er uændrede efter anonymisering', async () => {
    const ledelse = await logPaaSom('LEDELSE');
    const foer = (await ledelse.get('/api/noegletal')).body;
    await anonymiseringService.koer(NU);
    const efter = (await ledelse.get('/api/noegletal')).body;
    expect(efter).toEqual(foer);

    const [vare] = await query('SELECT status, afsender_butik_id FROM varelinje WHERE id = 1');
    expect(vare).toEqual({ status: 'modtaget', afsender_butik_id: 7 });
  });

  test('accept 3: en kundeseddel, der ikke er afsluttet, anonymiseres ikke', async () => {
    await anonymiseringService.koer(NU);
    const k = await kundesedler();
    expect(k[3].kunde_navn).toBe('Anna Berg');
    expect(k[2].kunde_navn).toBe('Ole Hansen'); // afsluttet for kun 10 dage siden
  });

  test('en anonymiseret kundeseddel vises uden kundens oplysninger', async () => {
    await anonymiseringService.koer(NU);
    const kundeseddel = (await (await logPaaSom('RO')).get('/api/kundesedler/1')).body;
    expect(kundeseddel.kundeNavn).toBeNull();
    expect(kundeseddel.sms[0].tekst).toBe('[anonymiseret]');
  });
});
