// Test af US12 – Log på som ledelse (T093, US12 accept 1–2, FR-002, FR-003). Ingen seed.
const request = require('supertest');
const { lavApp } = require('../../src/app');
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');

beforeAll(() => testDb.nulstil());
afterAll(() => testDb.luk());

describe('US12: Log på som ledelse', () => {
  test('accept 1: ledelsen logger på med ledelsens adgangskode og har adgang til nøgletallene', async () => {
    const agent = request.agent(lavApp());
    const login = await agent.post('/api/auth/login').send({ rolle: 'LEDELSE', password: 'test' });
    expect(login.status).toBe(200);
    expect(login.body).toEqual({ rolle: 'ledelse', navn: 'Ledelse', butik: null });

    expect((await agent.get('/api/auth/mig')).body.navn).toBe('Ledelse');
    expect((await agent.get('/api/noegletal')).status).toBe(200);
  });

  test('ledelsen med forkert adgangskode afvises med 401 og ser ingen nøgletal', async () => {
    const agent = request.agent(lavApp());
    const login = await agent.post('/api/auth/login').send({ rolle: 'LEDELSE', password: 'forkert' });
    expect(login.status).toBe(401);
    expect((await agent.get('/api/noegletal')).status).toBe(401);
  });

  test.each([
    ['password', { rolle: 'LEDELSE', password: '' }],
  ])('accept 2: login afvises, når %s er tomt', async (felt, krop) => {
    const svar = await request(lavApp()).post('/api/auth/login').send(krop);
    expect(svar.status).toBe(400);
    expect(svar.body.felter.map((f) => f.felt)).toContain(felt);
  });

  test.each([
    ['post', '/api/kundesedler'],
    ['get', '/api/kundesedler'],
    ['get', '/api/forespoergsler'],
    ['get', '/api/notifikationer'],
  ])('ledelsen har ikke adgang til butiksfunktionen %s %s (403)', async (metode, sti) => {
    const ledelse = await logPaaSom('LEDELSE');
    expect((await ledelse[metode](sti).send({})).status).toBe(403);
  });
});
