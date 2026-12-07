// Test af US8 – Markér en vare som modtaget (T076, US8 accept 1–2, FR-019).
// Seed us08: vare 1 afventer modtagelse, vare 2 er åben, vare 3 ikke tilgængelig (alle Roskilde).
// Vare 4 tilhører Vejle.
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');
const { query } = require('../../src/persistence/db');

let roskilde;
beforeEach(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us08_afventer_modtagelse.sql');
  roskilde = await logPaaSom('RO');
});
afterAll(() => testDb.luk());

describe('US8: Markér en vare som modtaget', () => {
  test('accept 1: en vare, der afventer modtagelse, kan markeres som modtaget', async () => {
    const svar = await roskilde.post('/api/varelinjer/1/modtaget');
    expect(svar.status).toBe(200);
    expect(svar.body.status).toBe('modtaget');
    // Butikken gør det selv, så der oprettes ingen notifikation
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM notifikation');
    expect(Number(n)).toBe(0);
  });

  test.each([
    [2, 'åben'],
    [3, 'ikke tilgængelig'],
  ])('accept 2: vare %i (%s) kan ikke markeres som modtaget (409)', async (id) => {
    const svar = await roskilde.post(`/api/varelinjer/${id}/modtaget`);
    expect(svar.status).toBe(409);
    expect(svar.body.fejl).toBe('Kun varer, der afventer modtagelse, kan markeres som modtaget');
  });

  test('en vare kan ikke markeres som modtaget to gange', async () => {
    await roskilde.post('/api/varelinjer/1/modtaget');
    expect((await roskilde.post('/api/varelinjer/1/modtaget')).status).toBe(409);
  });

  test('kun den oprettende butik kan markere varen som modtaget (403)', async () => {
    expect((await roskilde.post('/api/varelinjer/4/modtaget')).status).toBe(403);
  });
});
