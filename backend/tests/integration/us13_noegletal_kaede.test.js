// Test af US13 – Nøgletal for hele kæden (T099, US13 accept 1–2, FR-026, FR-028, SC-008).
// Seed us13: kendte tal (se kommentaren i seedfilen).
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');

let ledelse;
beforeAll(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us13_noegletal.sql');
  ledelse = await logPaaSom('LEDELSE');
});
afterAll(() => testDb.luk());

const kodeOgAntal = (liste) => liste.map((r) => [r.butik.kode, r.antal]);

describe('US13: Nøgletal for hele kæden', () => {
  test('accept 1: alle nøgletal stemmer med de kendte data', async () => {
    const svar = await ledelse.get('/api/noegletal');
    expect(svar.status).toBe(200);
    const n = svar.body;

    expect(n.butik).toBeNull();
    expect(n.antalForespoergsler).toBe(4);
    expect(n.antalForsendelser).toBe(3);
    expect(kodeOgAntal(n.senderMest)).toEqual([
      ['RO', 1], ['VE', 1], ['AAR', 1], ['KBH', 0], ['LY', 0], ['HILL', 0], ['AAL', 0],
    ]);
    expect(kodeOgAntal(n.modtagerMest)).toEqual([
      ['RO', 2], ['VE', 1], ['KBH', 0], ['LY', 0], ['HILL', 0], ['AAL', 0], ['AAR', 0],
    ]);
    expect(n.mestEfterspurgte).toEqual([
      { varenummer: 'P41', varenavn: 'Pegasus 41', kategori: 'loebesko', antal: 3 },
      { varenummer: 'T1', varenavn: 'Løbetrøje', kategori: 'loebetoej', antal: 2 },
      { varenummer: 'S1', varenavn: 'Sokker', kategori: 'tilbehoer', antal: 1 },
    ]);
    expect(n.statusFordeling).toEqual({
      aaben: 1, afventer_modtagelse: 1, modtaget: 2, ikke_tilgaengelig: 1, udloebet: 1,
    });
    expect(n.gnsTimerTilJa).toBe(10);
  });

  test('accept 2: kun forespørgsler i den valgte periode tæller med', async () => {
    const n = (await ledelse.get('/api/noegletal?fra=2026-11-15&til=2026-11-30')).body;
    expect(n.periode).toEqual({ fra: '2026-11-15', til: '2026-11-30' });
    expect(n.antalForespoergsler).toBe(1);
    expect(n.antalForsendelser).toBe(1);
    expect(n.gnsTimerTilJa).toBe(24);
    expect(n.statusFordeling).toMatchObject({ afventer_modtagelse: 1, ikke_tilgaengelig: 1, modtaget: 0 });
  });

  test('til-datoen tæller med', async () => {
    const n = (await ledelse.get('/api/noegletal?til=2026-12-01')).body;
    expect(n.antalForespoergsler).toBe(3);
  });

  test('en periode uden data giver nuller', async () => {
    const n = (await ledelse.get('/api/noegletal?fra=2025-01-01&til=2025-01-31')).body;
    expect(n.antalForespoergsler).toBe(0);
    expect(n.gnsTimerTilJa).toBeNull();
    expect(n.mestEfterspurgte).toEqual([]);
    expect(n.senderMest).toHaveLength(7);
  });

  test('fra efter til giver 400', async () => {
    const svar = await ledelse.get('/api/noegletal?fra=2026-12-10&til=2026-12-01');
    expect(svar.status).toBe(400);
    expect(svar.body.felter[0].felt).toBe('til');
  });
});
