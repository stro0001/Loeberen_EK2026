// Test af US1 – Log på som butik (T042, US1 accept 1–3, FR-001, FR-003). Ingen seed: kun de 7 butikker.
const request = require('supertest');
const { lavApp } = require('../../src/app');
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');

const app = lavApp();

beforeAll(() => testDb.nulstil());
afterAll(() => testDb.luk());

describe('US1: Log på som butik', () => {
  test('accept 1: login som Roskilde med butik og butikkens adgangskode (intet navn)', async () => {
    const agent = request.agent(app);
    const svar = await agent.post('/api/auth/login').send({ rolle: 'RO', password: 'test' });

    expect(svar.status).toBe(200);
    expect(svar.body).toEqual({
      rolle: 'butik',
      navn: 'Roskilde', // der logges ind som butik, så navnet er butikkens
      butik: { id: expect.any(Number), kode: 'RO', navn: 'Roskilde' },
    });
    expect(svar.headers['set-cookie'][0]).toMatch(/HttpOnly/i);

    // Sessionen husker butikken
    const mig = await agent.get('/api/auth/mig');
    expect(mig.status).toBe(200);
    expect(mig.body.butik.navn).toBe('Roskilde');
  });

  test.each([
    ['KBH', 'København'],
    ['LY', 'Lyngby'],
    ['HILL', 'Hillerød'],
    ['RO', 'Roskilde'],
    ['VE', 'Vejle'],
    ['AAL', 'Aalborg'],
    ['AAR', 'Aarhus'],
  ])('uafhængig test: login som %s viser %s', async (kode, navn) => {
    const agent = await logPaaSom(kode);
    const mig = await agent.get('/api/auth/mig');
    expect(mig.body.butik).toMatchObject({ kode, navn });
  });

  test.each([
    ['rolle', { rolle: '', password: 'x' }],
    ['password', { rolle: 'RO', password: '' }],
    ['password', { rolle: 'RO', password: '   ' }],
  ])('accept 2: login afvises, når %s mangler', async (felt, krop) => {
    const svar = await request(app).post('/api/auth/login').send(krop);
    expect(svar.status).toBe(400);
    expect(svar.body.fejl).toBeDefined();
    expect(svar.body.felter.map((f) => f.felt)).toContain(felt);
  });

  test('forkert adgangskode afvises med 401, og der oprettes ingen session', async () => {
    const agent = request.agent(app);
    const svar = await agent.post('/api/auth/login').send({ rolle: 'RO', password: 'forkert' });
    expect(svar.status).toBe(401);
    expect(svar.body.fejl).toBe('Forkert adgangskode');
    expect((await agent.get('/api/auth/mig')).status).toBe(401);
  });

  test('en butiks adgangskode virker ikke til en anden butik', async () => {
    const gemt = process.env.ADGANGSKODE_KBH;
    process.env.ADGANGSKODE_KBH = require('../../src/business/adgangskode').hashAdgangskode('kun-kbh');
    try {
      expect((await request(app).post('/api/auth/login').send({ rolle: 'KBH', password: 'kun-kbh' })).status).toBe(200);
      expect((await request(app).post('/api/auth/login').send({ rolle: 'RO', password: 'kun-kbh' })).status).toBe(401);
    } finally {
      process.env.ADGANGSKODE_KBH = gemt;
    }
  });

  test('en butik uden adgangskode i .env kan ikke logge ind (fail closed)', async () => {
    const gemt = process.env.ADGANGSKODE_VE;
    delete process.env.ADGANGSKODE_VE;
    try {
      expect((await request(app).post('/api/auth/login').send({ rolle: 'VE', password: 'test' })).status).toBe(401);
    } finally {
      process.env.ADGANGSKODE_VE = gemt;
    }
  });

  test('login med ukendt butik afvises', async () => {
    const svar = await request(app).post('/api/auth/login').send({ rolle: 'XX', navn: 'Mette', password: 'x' });
    expect(svar.status).toBe(400);
    expect(svar.body.felter).toEqual([{ felt: 'rolle', besked: 'Ukendt butik' }]);
  });

  test('accept 3: en butik kan ikke åbne ledelsens nøgletal (403)', async () => {
    const agent = await logPaaSom('RO');
    const svar = await agent.get('/api/noegletal');
    expect(svar.status).toBe(403);
    expect(svar.body.fejl).toBe('Kun ledelsen har adgang til nøgletallene');
  });

  test('log ud afslutter sessionen', async () => {
    const agent = await logPaaSom('VE');
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/mig')).status).toBe(401);
  });

  test('GET /api/butikker returnerer de 7 butikker uden login', async () => {
    const svar = await request(app).get('/api/butikker');
    expect(svar.status).toBe(200);
    expect(svar.body.map((b) => b.kode)).toEqual(['KBH', 'LY', 'HILL', 'RO', 'VE', 'AAL', 'AAR']);
  });
});
