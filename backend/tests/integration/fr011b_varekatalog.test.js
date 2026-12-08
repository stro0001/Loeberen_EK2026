// Test af varekataloget (FR-011b): ét varenummer har ét varenavn, og alle butikker må rette det. Ingen seed.
const request = require('supertest');
const { lavApp } = require('../../src/app');
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');

let roskilde;
beforeEach(async () => {
  await testDb.nulstil();
  roskilde = await logPaaSom('RO');
});
afterAll(() => testDb.luk());

const kunde = { initialer: 'MJ', kundeNavn: 'Mette', kundeTelefon: '12345678' };
const sko = (varenummer, varenavn) => ({ kategori: 'loebesko', varenummer, varenavn, stoerrelse: 'US 9', koen: 'herre' });

describe('FR-011b: Varekatalog', () => {
  test('et nyt varenummer huskes med sit navn og hvem der oprettede det', async () => {
    expect((await roskilde.get('/api/varer/1041')).status).toBe(404);
    await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1041', '  Pegasus   41 ')] });

    const vare = await roskilde.get('/api/varer/1041');
    expect(vare.status).toBe(200);
    expect(vare.body).toMatchObject({ varenummer: '1041', varenavn: 'Pegasus 41', oprettetAf: { kode: 'RO' }, rettetAf: null });
  });

  test('et kendt varenummer beholder sit navn, selv hvis en anden butik skriver det anderledes', async () => {
    await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1041', 'Pegasus 41')] });
    const vejle = await logPaaSom('VE');
    const ny = await vejle.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1041', 'PEGASUS41')] });

    expect(ny.status).toBe(201);
    expect(ny.body.varelinjer[0].varenavn).toBe('Pegasus 41');
  });

  test('samme varenummer i forskellige kategorier har stadig ét navn (kategorien hører ikke til nummeret)', async () => {
    const svar = await roskilde.post('/api/kundesedler').send({
      ...kunde,
      varelinjer: [sko('5000', 'Trail Pro'), { kategori: 'tilbehoer', varenummer: '5000', varenavn: 'trail pro' }],
    });
    expect(svar.status).toBe(201);
    expect(svar.body.varelinjer.map((v) => [v.kategori, v.varenavn])).toEqual([
      ['loebesko', 'Trail Pro'], ['tilbehoer', 'Trail Pro'],
    ]);
  });

  test('alle butikker må rette navnet, og rettelsen gælder også på gamle kundesedler', async () => {
    const seddel = (await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1041', 'Pegasis 41')] })).body;

    const vejle = await logPaaSom('VE');
    const rettet = await vejle.patch('/api/varer/1041').send({ varenavn: 'Pegasus 41' });
    expect(rettet.status).toBe(200);
    expect(rettet.body).toMatchObject({ varenavn: 'Pegasus 41', oprettetAf: { kode: 'RO' }, rettetAf: { kode: 'VE' } });
    expect(rettet.body.rettet).toEqual(expect.any(String));

    // Roskildes gamle kundeseddel og Vejles indgående forespørgsel viser det rettede navn
    expect((await roskilde.get(`/api/kundesedler/${seddel.id}`)).body.varelinjer[0].varenavn).toBe('Pegasus 41');
    expect((await vejle.get('/api/forespoergsler')).body[0].varelinjer[0].varenavn).toBe('Pegasus 41');
  });

  test.each([
    ['tomt navn', '1041', { varenavn: '   ' }, 400],
    ['ukendt varenummer', '9999', { varenavn: 'X' }, 404],
  ])('rettelse afvises ved %s', async (_, nr, krop, status) => {
    await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1041', 'Pegasus 41')] });
    expect((await roskilde.patch(`/api/varer/${nr}`).send(krop)).status).toBe(status);
  });

  test('kun butikker har adgang: uden login 401, ledelsen 403', async () => {
    expect((await request(lavApp()).get('/api/varer/1041')).status).toBe(401);
    const ledelse = await logPaaSom('LEDELSE');
    expect((await ledelse.get('/api/varer/1041')).status).toBe(403);
    expect((await ledelse.patch('/api/varer/1041').send({ varenavn: 'X' })).status).toBe(403);
  });
});
