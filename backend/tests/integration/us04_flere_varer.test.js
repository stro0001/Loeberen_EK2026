// Test af US4 – Flere varer på samme kundeseddel (T061, US4 accept 1–2, FR-004, FR-011). Ingen seed.
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');
const { query } = require('../../src/persistence/db');

let roskilde;
beforeEach(async () => {
  await testDb.nulstil();
  roskilde = await logPaaSom('RO');
});
afterAll(() => testDb.luk());

const kunde = { initialer: 'MJ', kundeNavn: 'Mette', kundeTelefon: '12345678' };

describe('US4: Flere varer på samme kundeseddel', () => {
  test('accept 1: tre varer i forskellige kategorier indgår i samme forespørgsel med hver sin status', async () => {
    const svar = await roskilde.post('/api/kundesedler').send({
      ...kunde,
      varelinjer: [
        { kategori: 'loebesko', varenummer: '1041', varenavn: 'Pegasus 41', stoerrelse: 'US 9', koen: 'herre' },
        { kategori: 'loebetoej', varenummer: '2001', varenavn: 'Løbetrøje', stoerrelse: 'M', koen: 'dame' },
        { kategori: 'tilbehoer', varenummer: '3001', varenavn: 'Sokker', note: 'one size' },
      ],
    });
    expect(svar.status).toBe(201);
    expect(svar.body.varelinjer.map((v) => v.status)).toEqual(['aaben', 'aaben', 'aaben']);

    // Én notifikation pr. anden butik, ikke én pr. vare
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM notifikation');
    expect(Number(n)).toBe(6);

    // Hos Vejle ligger alle tre varer i samme forespørgsel
    const vejle = await logPaaSom('VE');
    const forespoergsler = (await vejle.get('/api/forespoergsler')).body;
    expect(forespoergsler).toHaveLength(1);
    expect(forespoergsler[0].varelinjer).toHaveLength(3);
  });

  test('accept 2: en kundeseddel uden varer afvises', async () => {
    const svar = await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [] });
    expect(svar.status).toBe(400);
    expect(svar.body.felter.map((f) => f.felt)).toContain('varelinjer');
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM kundeseddel');
    expect(Number(n)).toBe(0);
  });

  test('fejlbeskeden siger, hvilken vare der mangler hvad', async () => {
    const svar = await roskilde.post('/api/kundesedler').send({
      ...kunde,
      varelinjer: [
        { kategori: 'tilbehoer', varenummer: '3001', varenavn: 'Sokker' },
        { kategori: 'loebetoej', varenummer: '2001', varenavn: 'Løbetrøje', koen: 'dame' },
      ],
    });
    expect(svar.status).toBe(400);
    expect(svar.body.felter).toEqual([{ felt: 'varelinjer[1].stoerrelse', besked: 'Vare 2: Vælg en størrelse' }]);
  });
});
