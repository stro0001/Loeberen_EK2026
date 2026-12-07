// Test af US11 – Automatisk udløb efter 5 dage (T089, US11 accept 1–3, FR-025, SC-005).
// Seed us11: kundeseddel 1 og 2 har frist 2026-12-06. Kundeseddel 3 er ny (frist 2026-12-11).
jest.mock('../../src/persistence/smsGateway');
const smsGateway = require('../../src/persistence/smsGateway');
const udloebService = require('../../src/business/udloebService');
const testDb = require('../hjaelpere/testDb');
const { query } = require('../../src/persistence/db');

const NU = new Date('2026-12-07T10:00:00Z'); // 6 dage efter kundeseddel 1 og 2

beforeEach(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us11_gammel_forespoergsel.sql');
  smsGateway.send.mockReset().mockResolvedValue({ id: 'sms_1' });
});
afterAll(() => testDb.luk());

const status = async () =>
  Object.fromEntries((await query('SELECT id, status FROM varelinje ORDER BY id')).map((v) => [v.id, v.status]));

describe('US11: Automatisk udløb efter 5 dage', () => {
  test('accept 1: varer uden ja udløber, og kunden får én afslags-SMS', async () => {
    await udloebService.koer(NU);
    expect((await status())[3]).toBe('udloebet');

    expect(smsGateway.send).toHaveBeenCalledTimes(1);
    expect(smsGateway.send.mock.calls[0][0].til).toBe('87654321');
    const sms = await query('SELECT type FROM sms_besked WHERE kundeseddel_id = 2');
    expect(sms.map((s) => s.type)).toEqual(['afslag']);
  });

  test('accept 2: kun varen uden ja udløber', async () => {
    await udloebService.koer(NU);
    const s = await status();
    expect(s[1]).toBe('udloebet');
    expect(s[2]).toBe('afventer_modtagelse');
  });

  test('accept 3: en ny forespørgsel udløber ikke', async () => {
    await udloebService.koer(NU);
    expect((await status())[4]).toBe('aaben');
  });

  test('udløb giver en notifikation til den oprettende butik', async () => {
    await udloebService.koer(NU);
    const notifikationer = await query("SELECT varelinje_id FROM notifikation WHERE butik_id = 4 ORDER BY varelinje_id");
    expect(notifikationer.map((n) => n.varelinje_id)).toEqual([1, 3]);
  });

  test('jobbet kan køre igen uden at gøre noget to gange', async () => {
    await udloebService.koer(NU);
    await udloebService.koer(NU);
    expect(smsGateway.send).toHaveBeenCalledTimes(1);
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM notifikation');
    expect(Number(n)).toBe(2);
  });

  test('før fristen sker der intet', async () => {
    await udloebService.koer(new Date('2026-12-05T10:00:00Z'));
    expect(Object.values(await status())).not.toContain('udloebet');
  });
});
