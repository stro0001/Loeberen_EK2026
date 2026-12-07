// Test af US14 – Nøgletal for en enkelt butik (T102, US14 accept 1, FR-027). Genbruger seed us13.
// For én butik: kundesedler, butikken har oprettet, og varer, den har sendt.
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');

let ledelse;
beforeAll(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us13_noegletal.sql');
  ledelse = await logPaaSom('LEDELSE');
});
afterAll(() => testDb.luk());

describe('US14: Nøgletal for en enkelt butik', () => {
  test('accept 1: Vejles nøgletal', async () => {
    const svar = await ledelse.get('/api/noegletal?butik=VE');
    expect(svar.status).toBe(200);
    const n = svar.body;
    expect(n.butik).toMatchObject({ kode: 'VE', navn: 'Vejle' });
    expect(n.antalForespoergsler).toBe(1); // kundeseddel 3
    expect(n.antalForsendelser).toBe(1); // Vejle sendte vare 2
    expect(n.mestEfterspurgte.map((v) => v.varenummer)).toEqual(['P41', 'T1']);
    expect(n.statusFordeling).toMatchObject({ modtaget: 1, udloebet: 1, aaben: 0 });
    expect(n.gnsTimerTilJa).toBe(2);
    expect(n.senderMest).toHaveLength(7); // alle butikker, så Vejle kan sammenlignes
  });

  test('accept 1: Vejle inden for en periode', async () => {
    const n = (await ledelse.get('/api/noegletal?butik=VE&fra=2026-11-01&til=2026-11-30')).body;
    expect(n.antalForespoergsler).toBe(0);
    expect(n.antalForsendelser).toBe(1); // vare 2 er fra en kundeseddel i november
  });

  test('ukendt butik giver 400', async () => {
    const svar = await ledelse.get('/api/noegletal?butik=XX');
    expect(svar.status).toBe(400);
    expect(svar.body.felter[0].felt).toBe('butik');
  });
});
