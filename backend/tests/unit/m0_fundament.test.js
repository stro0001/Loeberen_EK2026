// Røgtest af fundamentet (M0): app.js starter uden database, /health svarer, Swagger virker,
// kontrakten håndhæves, og adgangskontrollen afviser uden login.
const request = require('supertest');
const { lavApp } = require('../../src/app');
const { tilCamel } = require('../../src/persistence/mapning');

describe('Fundament (M0)', () => {
  const app = lavApp();

  test('GET /api/health svarer ok', async () => {
    const svar = await request(app).get('/api/health');
    expect(svar.status).toBe(200);
    expect(svar.body).toEqual({ status: 'ok' });
  });

  test('Swagger UI ligger på /api/docs', async () => {
    const svar = await request(app).get('/api/docs/');
    expect(svar.status).toBe(200);
    expect(svar.text).toContain('swagger');
  });

  test('ukendt sti giver 404 som JSON', async () => {
    const svar = await request(app).get('/api/findes-ikke');
    expect(svar.status).toBe(404);
    expect(svar.body.fejl).toBeDefined();
  });

  test('butiksstier kræver login (401)', async () => {
    const svar = await request(app).get('/api/forespoergsler');
    expect(svar.status).toBe(401);
    expect(svar.body.fejl).toBe('Du er ikke logget på');
  });

  test('kontrakten afviser et login uden navn med danske feltfejl (400)', async () => {
    const svar = await request(app).post('/api/auth/login').send({ rolle: 'RO', password: 'x' });
    expect(svar.status).toBe(400);
    expect(svar.body.felter.map((f) => f.felt)).toContain('navn');
  });

  test('mapning giver camelCase og ISO-datoer', () => {
    const r = tilCamel({ afsender_butik_id: 3, oprettet: new Date('2026-12-07T10:00:00Z') });
    expect(r).toEqual({ afsenderButikId: 3, oprettet: '2026-12-07T10:00:00.000Z' });
  });
});
