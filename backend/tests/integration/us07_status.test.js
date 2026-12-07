// Test af US7 – Følg status på mine forespørgsler (T072, US7 accept 1–3, FR-017, FR-018).
// Seed us07: én Roskilde-kundeseddel med varer i alle 5 statusser og notifikationer.
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');

let roskilde;
beforeEach(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us07_status_blandet.sql');
  roskilde = await logPaaSom('RO');
});
afterAll(() => testDb.luk());

describe('US7: Følg status på mine forespørgsler', () => {
  test('accept 1: en vare med ja står som afventer modtagelse med afsender og kommentar', async () => {
    const [kundeseddel] = (await roskilde.get('/api/kundesedler')).body;
    const vare = kundeseddel.varelinjer.find((v) => v.id === 2);
    expect(vare.status).toBe('afventer_modtagelse');
    expect(vare.afsenderButik.navn).toBe('Aarhus');
    expect(vare.svar[0].kommentar).toBe('Sendes i morgen');

    const ulaeste = (await roskilde.get('/api/notifikationer?ulaest=true')).body;
    expect(ulaeste.map((n) => n.varelinjeId)).toContain(2);
  });

  test('accept 2: ikke tilgængelig og udløbet giver notifikationer', async () => {
    const tekster = (await roskilde.get('/api/notifikationer')).body.map((n) => n.tekst);
    expect(tekster).toEqual(
      expect.arrayContaining(['Sokker er ikke tilgængelig i nogen butik', 'Kasket er udløbet uden et ja'])
    );
  });

  test('accept 3: oversigten viser status for hver vare', async () => {
    const svar = await roskilde.get('/api/kundesedler');
    expect(svar.status).toBe(200);
    expect(svar.body[0].varelinjer.map((v) => v.status)).toEqual([
      'aaben',
      'afventer_modtagelse',
      'modtaget',
      'ikke_tilgaengelig',
      'udloebet',
    ]);
  });

  test('ulæste notifikationer kan filtreres og markeres som læst', async () => {
    const alle = (await roskilde.get('/api/notifikationer')).body;
    expect(alle).toHaveLength(4); // kun Roskildes egne
    const ulaeste = (await roskilde.get('/api/notifikationer?ulaest=true')).body;
    expect(ulaeste).toHaveLength(3);

    expect((await roskilde.post(`/api/notifikationer/${ulaeste[0].id}/laest`)).status).toBe(204);
    expect((await roskilde.get('/api/notifikationer?ulaest=true')).body).toHaveLength(2);
  });

  test('en butik kan ikke markere en anden butiks notifikation (404)', async () => {
    expect((await roskilde.post('/api/notifikationer/5/laest')).status).toBe(404);
  });

  test('andre butikker ser ikke Roskildes kundesedler', async () => {
    expect((await (await logPaaSom('VE')).get('/api/kundesedler')).body).toEqual([]);
  });
});
