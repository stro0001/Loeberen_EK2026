// Test af US5 – Besvar en forespørgsel (T058, US5 accept 1–5, edge case om samtidige ja, FR-013, FR-014).
// Seed us05: Roskilde-kundeseddel 1 med vare 1 (A) og vare 2 (B), begge åbne.
jest.mock('../../src/persistence/smsGateway');
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');
const { query } = require('../../src/persistence/db');

beforeEach(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us05_aaben_forespoergsel.sql');
});
afterAll(() => testDb.luk());

describe('US5: Besvar en forespørgsel', () => {
  test('accept 1: Aarhus svarer ja med kommentar og bliver afsender', async () => {
    const aarhus = await logPaaSom('AAR');
    const svar = await aarhus.post('/api/varelinjer/1/svar').send({ svar: 'ja', kommentar: 'Sendes i morgen' });

    expect(svar.status).toBe(201);
    expect(svar.body.status).toBe('afventer_modtagelse');
    expect(svar.body.afsenderButik.kode).toBe('AAR');

    // Roskilde får en notifikation om statusskiftet (FR-017)
    const notifikationer = await query("SELECT * FROM notifikation WHERE butik_id = 4 AND type = 'status_aendret'");
    expect(notifikationer).toHaveLength(1);
    expect(notifikationer[0].tekst).toContain('Aarhus sender Pegasus 41');
  });

  test('accept 2 + 3: ja til A og nej til B. A forsvinder hos de andre, B er stadig åben', async () => {
    const aarhus = await logPaaSom('AAR');
    await aarhus.post('/api/varelinjer/1/svar').send({ svar: 'ja' });
    await aarhus.post('/api/varelinjer/2/svar').send({ svar: 'nej' });

    const vejle = await logPaaSom('VE');
    const forespoergsler = (await vejle.get('/api/forespoergsler')).body;
    expect(forespoergsler).toHaveLength(1);
    expect(forespoergsler[0].varelinjer.map((v) => v.id)).toEqual([2]);
    expect(forespoergsler[0]).not.toHaveProperty('kundeNavn');

    // Aarhus ser stadig B, men med sit eget nej
    const egne = (await aarhus.get('/api/forespoergsler')).body;
    expect(egne[0].varelinjer[0].svar[0].svar).toBe('nej');
  });

  test('accept 3: ja til en løst vare afvises med 409', async () => {
    await (await logPaaSom('AAR')).post('/api/varelinjer/1/svar').send({ svar: 'ja' });
    const svar = await (await logPaaSom('VE')).post('/api/varelinjer/1/svar').send({ svar: 'ja' });
    expect(svar.status).toBe(409);
    expect(svar.body.fejl).toBe('Varen sendes allerede af en anden butik');
  });

  test('accept 4: et svar kræver kun ja/nej, kommentaren er valgfri', async () => {
    const svar = await (await logPaaSom('KBH')).post('/api/varelinjer/1/svar').send({ svar: 'nej' });
    expect(svar.status).toBe(201);
    expect((await (await logPaaSom('KBH')).post('/api/varelinjer/2/svar').send({})).status).toBe(400);
  });

  test('accept 5: det fremgår, hvilken butik der svarede hvad og hvornår', async () => {
    await (await logPaaSom('KBH')).post('/api/varelinjer/1/svar').send({ svar: 'nej' });
    await (await logPaaSom('AAR')).post('/api/varelinjer/1/svar').send({ svar: 'ja' });

    const kundeseddel = (await (await logPaaSom('RO')).get('/api/kundesedler/1')).body;
    const svar = kundeseddel.varelinjer[0].svar;
    expect(svar.map((s) => [s.butik.kode, s.svar])).toEqual([
      ['KBH', 'nej'],
      ['AAR', 'ja'],
    ]);
    expect(svar.every((s) => s.tidspunkt)).toBe(true);
  });

  test('edge case: to samtidige ja giver kun ét accepteret', async () => {
    const [aarhus, vejle] = await Promise.all([logPaaSom('AAR'), logPaaSom('VE')]);
    const svar = await Promise.all([
      aarhus.post('/api/varelinjer/1/svar').send({ svar: 'ja' }),
      vejle.post('/api/varelinjer/1/svar').send({ svar: 'ja' }),
    ]);
    expect(svar.map((s) => s.status).sort()).toEqual([201, 409]);
    const [{ n }] = await query("SELECT COUNT(*) AS n FROM svar WHERE varelinje_id = 1 AND svar = 'ja'");
    expect(Number(n)).toBe(1);
  });

  test('den oprettende butik kan ikke svare (403), og en butik kan ikke svare to gange (409)', async () => {
    expect((await (await logPaaSom('RO')).post('/api/varelinjer/1/svar').send({ svar: 'ja' })).status).toBe(403);
    const kbh = await logPaaSom('KBH');
    await kbh.post('/api/varelinjer/1/svar').send({ svar: 'nej' });
    const igen = await kbh.post('/api/varelinjer/1/svar').send({ svar: 'ja' });
    expect(igen.status).toBe(409);
    expect(igen.body.fejl).toBe('Din butik har allerede svaret på denne vare');
  });

  test('ukendt vare giver 404', async () => {
    expect((await (await logPaaSom('KBH')).post('/api/varelinjer/999/svar').send({ svar: 'ja' })).status).toBe(404);
  });
});
