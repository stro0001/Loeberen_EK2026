// Test af US6 – Varen eller forespørgslen er afgjort (T065, US6 accept 1–2, FR-015, FR-016).
// Seed us06: vare 1 har 5 nej. Kundeseddel 2 har to åbne varer (2 og 3).
jest.mock('../../src/persistence/smsGateway');
const smsGateway = require('../../src/persistence/smsGateway');
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');
const { query } = require('../../src/persistence/db');

beforeEach(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us06_fem_nej.sql');
  smsGateway.send.mockReset().mockResolvedValue({ id: 'sms_1' });
});
afterAll(() => testDb.luk());

describe('US6: Varen eller forespørgslen er afgjort', () => {
  test('accept 1: det sjette nej gør straks varen ikke tilgængelig', async () => {
    const svar = await (await logPaaSom('AAR')).post('/api/varelinjer/1/svar').send({ svar: 'nej' });
    expect(svar.status).toBe(201);
    expect(svar.body.status).toBe('ikke_tilgaengelig');

    const notifikationer = await query("SELECT tekst FROM notifikation WHERE butik_id = 4 AND varelinje_id = 1");
    expect(notifikationer[0].tekst).toContain('ikke tilgængelig');
  });

  test('accept 2: ja til A fra Vejle og ja til B fra Aalborg afslutter forespørgslen hos de andre', async () => {
    await (await logPaaSom('VE')).post('/api/varelinjer/2/svar').send({ svar: 'ja' });
    await (await logPaaSom('AAL')).post('/api/varelinjer/3/svar').send({ svar: 'ja' });

    const kundeseddel = (await (await logPaaSom('RO')).get('/api/kundesedler/2')).body;
    expect(kundeseddel.varelinjer.map((v) => v.afsenderButik.kode)).toEqual(['VE', 'AAL']);

    // Forespørgslen forsvinder hos de andre butikker (FR-016)
    const kbh = (await (await logPaaSom('KBH')).get('/api/forespoergsler')).body;
    expect(kbh.map((f) => f.kundeseddelId)).not.toContain(2);
  });

  test('en ikke tilgængelig vare forsvinder også hos de andre butikker', async () => {
    await (await logPaaSom('AAR')).post('/api/varelinjer/1/svar').send({ svar: 'nej' });
    const kbh = (await (await logPaaSom('KBH')).get('/api/forespoergsler')).body;
    expect(kbh.map((f) => f.kundeseddelId)).toEqual([2]);
  });
});
