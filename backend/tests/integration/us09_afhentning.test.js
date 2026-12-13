// Test af US9 – Kunden får besked om afhentning (T082, US9 accept 1–4, FR-020, FR-021, FR-024).
// Seed us09: kundeseddel 1 har to modtagne varer. Kundeseddel 2 har en modtaget og en åben vare.
jest.mock('../../src/persistence/smsGateway');
const smsGateway = require('../../src/persistence/smsGateway');
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');

let roskilde;
beforeEach(async () => {
  await testDb.nulstil();
  await testDb.indlaesSeed('us09_alle_modtaget.sql');
  smsGateway.send.mockReset().mockResolvedValue({ id: 'sms_1' });
  roskilde = await logPaaSom('RO');
});
afterAll(() => testDb.luk());

describe('US9: Kunden får besked om afhentning', () => {
  test('kundesedlen er klar til SMS, når alle varer er modtaget', async () => {
    const kundeseddel = (await roskilde.get('/api/kundesedler/1')).body;
    expect(kundeseddel.klarTilSms).toBe(true);
  });

  test('accept 1: standardbeskeden sendes som én SMS med butik og varer', async () => {
    const svar = await roskilde.post('/api/kundesedler/1/sms');
    expect(svar.status).toBe(201);
    expect(svar.body).toHaveLength(1);
    expect(svar.body[0].type).toBe('afhentning');

    expect(smsGateway.send).toHaveBeenCalledTimes(1);
    const { til, tekst } = smsGateway.send.mock.calls[0][0];
    expect(til).toBe('12345678');
    expect(tekst).toContain('Løberen Roskilde');
    expect(tekst).toContain('Pegasus 41');
    expect(tekst).toContain('Løbetrøje');

    // SMS sendt: kundesedlen afventer nu kundeafhentning og er ikke afsluttet endnu
    const kundeseddel = (await roskilde.get('/api/kundesedler/1')).body;
    expect(kundeseddel.afsluttet).toBeNull();
    expect(kundeseddel.afhentet).toBeNull();
    expect(kundeseddel.klarTilSms).toBe(false);
  });

  test('accept 2: udkastet kan rettes og sendes, når medarbejderen bekræfter', async () => {
    const udkast = await roskilde.get('/api/kundesedler/1/sms-udkast');
    expect(udkast.status).toBe(200);
    expect(udkast.body.tekst).toContain('Hej Mette Jensen');
    expect(smsGateway.send).not.toHaveBeenCalled();

    const tekst = 'Hej Mette. Dine sko og din trøje ligger klar i Roskilde. Mvh Løberen';
    const svar = await roskilde.post('/api/kundesedler/1/sms').send({ tekst });
    expect(svar.status).toBe(201);
    expect(smsGateway.send.mock.calls[0][0].tekst).toBe(tekst);
  });

  test('accept 3: ingen SMS, mens en vare stadig er åben', async () => {
    const kundeseddel = (await roskilde.get('/api/kundesedler/2')).body;
    expect(kundeseddel.klarTilSms).toBe(false);
    expect((await roskilde.post('/api/kundesedler/2/sms')).status).toBe(409);
    expect((await roskilde.get('/api/kundesedler/2/sms-udkast')).status).toBe(409);
    expect(smsGateway.send).not.toHaveBeenCalled();
  });

  test('accept 4: tidspunktet for SMS\'en fremgår af kundesedlen', async () => {
    await roskilde.post('/api/kundesedler/1/sms');
    const { sms } = (await roskilde.get('/api/kundesedler/1')).body;
    expect(sms).toHaveLength(1);
    expect(new Date(sms[0].sendt).toString()).not.toBe('Invalid Date');
  });

  test('edge case: fejler afsendelsen, gemmes SMS\'en med fejl og kan sendes igen', async () => {
    smsGateway.send.mockRejectedValueOnce(new Error('SMS-tjenesten svarede ikke. Prøv igen senere.'));
    const svar = await roskilde.post('/api/kundesedler/1/sms');
    expect(svar.status).toBe(502);

    let kundeseddel = (await roskilde.get('/api/kundesedler/1')).body;
    expect(kundeseddel.sms[0].sendt).toBeNull();
    expect(kundeseddel.sms[0].fejl).toContain('svarede ikke');
    expect(kundeseddel.varelinjer.every((v) => v.status === 'modtaget')).toBe(true); // status ændres ikke
    expect(kundeseddel.afsluttet).toBeNull();

    const igen = await roskilde.post(`/api/sms/${kundeseddel.sms[0].id}/gensend`);
    expect(igen.status).toBe(200);
    expect(igen.body.sendt).not.toBeNull();
    kundeseddel = (await roskilde.get('/api/kundesedler/1')).body;
    expect(kundeseddel.afsluttet).toBeNull(); // afventer stadig kundeafhentning
  });

  test('standardbeskeden fortæller, at SMS\'en ikke kan besvares', async () => {
    await roskilde.post('/api/kundesedler/1/sms');
    const { tekst } = smsGateway.send.mock.calls[0][0];
    expect(tekst).toContain('Denne SMS kan ikke besvares');
    expect(tekst).toContain('ring til Løberen Roskilde eller kig forbi butikken');
  });

  test('kundeafhentning: "Afhentet" afslutter kundesedlen', async () => {
    await roskilde.post('/api/kundesedler/1/sms');
    const svar = await roskilde.post('/api/kundesedler/1/afhentet');
    expect(svar.status).toBe(200);
    expect(svar.body.afhentet).not.toBeNull();
    expect(svar.body.afsluttet).not.toBeNull();

    // Kan ikke markeres to gange
    expect((await roskilde.post('/api/kundesedler/1/afhentet')).status).toBe(409);
  });

  test('kundeafhentning: kan ikke markeres som afhentet, før SMS\'en er sendt', async () => {
    expect((await roskilde.post('/api/kundesedler/1/afhentet')).status).toBe(409);

    smsGateway.send.mockRejectedValueOnce(new Error('nede'));
    await roskilde.post('/api/kundesedler/1/sms');
    expect((await roskilde.post('/api/kundesedler/1/afhentet')).status).toBe(409);
    expect((await roskilde.get('/api/kundesedler/1')).body.afhentet).toBeNull();
  });

  test('kundeafhentning: en anden butik kan ikke markere afhentet (403)', async () => {
    await roskilde.post('/api/kundesedler/1/sms');
    expect((await (await logPaaSom('VE')).post('/api/kundesedler/1/afhentet')).status).toBe(403);
  });

  test('der kan ikke sendes en afhentnings-SMS to gange', async () => {
    await roskilde.post('/api/kundesedler/1/sms');
    expect((await roskilde.post('/api/kundesedler/1/sms')).status).toBe(409);
  });

  test('en anden butik kan ikke sende SMS for kundesedlen (403)', async () => {
    expect((await (await logPaaSom('VE')).post('/api/kundesedler/1/sms')).status).toBe(403);
  });
});
