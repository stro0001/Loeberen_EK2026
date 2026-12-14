// Test af varekataloget (FR-011b): ét stylenr har ét varenavn. Navne fra varesortimentet er låst,
// andre må alle butikker rette. Seed: fr011b_varesortiment.sql (kun i 'Varesortiment'-testene).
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
const sko = (stylenr, varenavn) => ({ kategori: 'loebesko', stylenr, varenavn, stoerrelse: 'US 9', koen: 'herre' });

describe('FR-011b: Varekatalog', () => {
  test('et nyt stylenr huskes med sit navn og hvem der oprettede det', async () => {
    expect((await roskilde.get('/api/varer/1041')).status).toBe(404);
    await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1041', '  Pegasus   41 ')] });

    const vare = await roskilde.get('/api/varer/1041');
    expect(vare.status).toBe(200);
    expect(vare.body).toMatchObject({ stylenr: '1041', varenavn: 'Pegasus 41', oprettetAf: { kode: 'RO' }, rettetAf: null });
  });

  test('et kendt stylenr beholder sit navn, selv hvis en anden butik skriver det anderledes', async () => {
    await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1041', 'Pegasus 41')] });
    const vejle = await logPaaSom('VE');
    const ny = await vejle.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1041', 'PEGASUS41')] });

    expect(ny.status).toBe(201);
    expect(ny.body.varelinjer[0].varenavn).toBe('Pegasus 41');
  });

  test('samme stylenr i forskellige kategorier har stadig ét navn (kategorien hører ikke til nummeret)', async () => {
    const svar = await roskilde.post('/api/kundesedler').send({
      ...kunde,
      varelinjer: [sko('5000', 'Trail Pro'), { kategori: 'tilbehoer', stylenr: '5000', varenavn: 'trail pro' }],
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
    ['ukendt stylenr', '9999', { varenavn: 'X' }, 404],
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

describe('FR-011b: Varesortiment og søgning', () => {
  beforeEach(() => testDb.indlaesSeed('fr011b_varesortiment.sql'));

  test('et stylenr fra varesortimentet slås op, også med små bogstaver og med /', async () => {
    const vare = await roskilde.get('/api/varer/1142-m10802hr');
    expect(vare.status).toBe(200);
    expect(vare.body).toMatchObject({
      stylenr: '1142-M10802HR', varenavn: 'New Balance Infinion 1080 v15', fraSortiment: true, oprettetAf: null,
    });
    const medSkraastreg = await roskilde.get(`/api/varer/${encodeURIComponent('9999-MINDEPARK/STADI')}`);
    expect(medSkraastreg.body.varenavn).toBe('O-Kort Mindepark/Stadion m. Poster');
  });

  test('en kundeseddel med et stylenr fra varesortimentet får sortimentets navn', async () => {
    const svar = await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('1142-m10802hr', 'Noget andet')] });
    expect(svar.status).toBe(201);
    expect(svar.body.varelinjer[0]).toMatchObject({ stylenr: '1142-M10802HR', varenavn: 'New Balance Infinion 1080 v15' });
  });

  test('navne fra varesortimentet kan ikke rettes (409), og navnet er uændret', async () => {
    const svar = await roskilde.patch('/api/varer/1142-M10802HR').send({ varenavn: 'Forkert' });
    expect(svar.status).toBe(409);
    expect((await roskilde.get('/api/varer/1142-M10802HR')).body.varenavn).toBe('New Balance Infinion 1080 v15');
  });

  test('søgning på varenavn giver forslag med stylenr, og samme navn kan have flere stylenr', async () => {
    const svar = await roskilde.get('/api/varer').query({ soeg: 'infinion' });
    expect(svar.status).toBe(200);
    expect(svar.body.map((v) => v.stylenr)).toEqual(['1142-M10802HR', '1142-M10808E0']);
    expect(svar.body[0]).toMatchObject({ varenavn: 'New Balance Infinion 1080 v15', fraSortiment: true });
  });

  test('søgning virker også på stylenr og finder egne varer', async () => {
    await roskilde.post('/api/kundesedler').send({ ...kunde, varelinjer: [sko('7001', 'Infinion egen')] });
    expect((await roskilde.get('/api/varer').query({ soeg: 'M86014' })).body.map((v) => v.stylenr)).toEqual(['1142-M86014E']);
    const egen = (await roskilde.get('/api/varer').query({ soeg: 'infinion egen' })).body;
    expect(egen).toEqual([expect.objectContaining({ stylenr: '7001', fraSortiment: false })]);
  });

  test('under 2 tegn giver ingen forslag, og % søges som almindeligt tegn', async () => {
    expect((await roskilde.get('/api/varer').query({ soeg: 'N' })).body).toEqual([]);
    expect((await roskilde.get('/api/varer')).body).toEqual([]);
    expect((await roskilde.get('/api/varer').query({ soeg: '0%' })).body.map((v) => v.stylenr)).toEqual(['88-436058']);
  });

  test('kun butikker kan søge: uden login 401, ledelsen 403', async () => {
    expect((await request(lavApp()).get('/api/varer?soeg=infinion')).status).toBe(401);
    const ledelse = await logPaaSom('LEDELSE');
    expect((await ledelse.get('/api/varer?soeg=infinion')).status).toBe(403);
  });
});
