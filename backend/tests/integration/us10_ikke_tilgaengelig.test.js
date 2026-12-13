// Test af US10 – Besked om varer, der ikke kan skaffes (T086, US10 accept 1–2, FR-022, FR-023, SC-009).
// Seed us10: kundeseddel 1 er delvist leveret. Kundeseddel 2 har én åben vare med 5 nej.
jest.mock('../../src/persistence/smsGateway');
const smsGateway = require('../../src/persistence/smsGateway');
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');

let roskilde;
beforeEach(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us10_delvist_og_ingen.sql');
  smsGateway.send.mockReset().mockResolvedValue({ id: 'sms_1' });
  roskilde = await logPaaSom('RO');
});
afterAll(() => testDb.luk());

describe('US10: Besked om varer, der ikke kan skaffes', () => {
  test('accept 1: delvis levering giver afhentnings-SMS og lige efter en SMS om den manglende vare', async () => {
    const svar = await roskilde.post('/api/kundesedler/1/sms');
    expect(svar.status).toBe(201);
    expect(svar.body.map((s) => s.type)).toEqual(['afhentning', 'ikke_tilgaengelig']);

    const tekster = smsGateway.send.mock.calls.map(([sms]) => sms.tekst);
    expect(tekster[0]).toContain('Pegasus 41');
    expect(tekster[1]).toContain('Vi kunne desværre ikke skaffe: Løbetrøje');

    // Begge SMS'er er sendt, men kunden har ikke hentet varen endnu
    expect((await roskilde.get('/api/kundesedler/1')).body.afsluttet).toBeNull();

    // Når kunden har hentet varen, er kundesedlen afsluttet (FR-032)
    expect((await roskilde.post('/api/kundesedler/1/afhentet')).status).toBe(200);
    expect((await roskilde.get('/api/kundesedler/1')).body.afsluttet).not.toBeNull();
  });

  test('accept 2: når ingen varer kan skaffes, får kunden automatisk én afslags-SMS', async () => {
    const svar = await (await logPaaSom('AAR')).post('/api/varelinjer/3/svar').send({ svar: 'nej' });
    expect(svar.body.status).toBe('ikke_tilgaengelig');

    expect(smsGateway.send).toHaveBeenCalledTimes(1);
    expect(smsGateway.send.mock.calls[0][0]).toMatchObject({ til: '87654321' });
    expect(smsGateway.send.mock.calls[0][0].tekst).toContain('de varer, du har bestilt');

    const kundeseddel = (await roskilde.get('/api/kundesedler/2')).body;
    expect(kundeseddel.sms.map((s) => s.type)).toEqual(['afslag']); // ingen afhentnings-SMS
    expect(kundeseddel.klarTilSms).toBe(false);
    expect(kundeseddel.afsluttet).not.toBeNull(); // afsluttet efter afslags-SMS'en (FR-032)
  });

  test('fejler den automatiske afslags-SMS, ændres svaret ikke, og SMS\'en kan sendes igen', async () => {
    smsGateway.send.mockRejectedValueOnce(new Error('nede'));
    const svar = await (await logPaaSom('AAR')).post('/api/varelinjer/3/svar').send({ svar: 'nej' });
    expect(svar.status).toBe(201);

    const { sms, afsluttet } = (await roskilde.get('/api/kundesedler/2')).body;
    expect(sms[0].fejl).toBe('nede');
    expect(afsluttet).toBeNull();

    expect((await roskilde.post(`/api/sms/${sms[0].id}/gensend`)).status).toBe(200);
    expect((await roskilde.get('/api/kundesedler/2')).body.afsluttet).not.toBeNull();
  });
});
