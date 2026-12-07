// Test af US2 – Opret kundeseddel og send forespørgsel (T048, US2 accept 1–4, SC-006, FR-012, FR-029).
// Ingen seed: kun de 7 butikker fra schema.sql.
const { logPaaSom } = require('../hjaelpere/logPaa');
const testDb = require('../hjaelpere/testDb');
const { query } = require('../../src/persistence/db');

const gyldig = () => ({
  initialer: 'MJ',
  kundeNavn: 'Mette Jensen',
  kundeTelefon: '12345678',
  varelinjer: [
    { kategori: 'loebesko', varenummer: '1012345', varenavn: 'Pegasus 41', antal: 2, stoerrelse: 'US 9', koen: 'herre' },
  ],
});

let roskilde;

beforeEach(async () => {
  await testDb.nulstil();
  roskilde = await logPaaSom('RO', 'Mette');
});
afterAll(() => testDb.luk());

const antalRaekker = async (tabel) => Number((await query(`SELECT COUNT(*) AS n FROM ${tabel}`))[0].n);

describe('US2: Opret kundeseddel og send forespørgsel', () => {
  test('accept 1: kundesedlen gemmes, og de 6 andre butikker får en notifikation', async () => {
    const svar = await roskilde.post('/api/kundesedler').send(gyldig());

    expect(svar.status).toBe(201);
    expect(svar.body.oprettendeButik).toMatchObject({ kode: 'RO', navn: 'Roskilde' });
    expect(svar.body.kundeNavn).toBe('Mette Jensen');
    expect(svar.body.varelinjer).toHaveLength(1);
    expect(svar.body.varelinjer[0]).toMatchObject({ varenavn: 'Pegasus 41', antal: 2, status: 'aaben' });

    const notifikationer = await query(
      `SELECT b.kode, n.type FROM notifikation n JOIN butik b ON b.id = n.butik_id
       WHERE n.kundeseddel_id = ? ORDER BY b.kode`,
      [svar.body.id]
    );
    expect(notifikationer.map((n) => n.kode).sort()).toEqual(['AAL', 'AAR', 'HILL', 'KBH', 'LY', 'VE']);
    expect(notifikationer.every((n) => n.type === 'ny_forespoergsel')).toBe(true);
  });

  test('frist er 5 døgn efter oprettelse (FR-025)', async () => {
    const svar = await roskilde.post('/api/kundesedler').send(gyldig());
    const forskel = new Date(svar.body.frist) - new Date(svar.body.oprettet);
    expect(forskel).toBe(5 * 24 * 60 * 60 * 1000);
  });

  test('accept 2: uden antal bliver antallet 1', async () => {
    const data = gyldig();
    delete data.varelinjer[0].antal;
    const svar = await roskilde.post('/api/kundesedler').send(data);
    expect(svar.status).toBe(201);
    expect(svar.body.varelinjer[0].antal).toBe(1);
  });

  test.each([
    ['varenummer', (d) => delete d.varelinjer[0].varenummer, 'varelinjer[0].varenummer'],
    ['varenavn', (d) => delete d.varelinjer[0].varenavn, 'varelinjer[0].varenavn'],
    ['kategori', (d) => delete d.varelinjer[0].kategori, 'varelinjer[0].kategori'],
    ['initialer', (d) => delete d.initialer, 'initialer'],
    ['kundens navn', (d) => delete d.kundeNavn, 'kundeNavn'],
    ['telefonnummer', (d) => delete d.kundeTelefon, 'kundeTelefon'],
    ['initialer (kun mellemrum)', (d) => (d.initialer = '   '), 'initialer'],
    ['varenummer (kun mellemrum)', (d) => (d.varelinjer[0].varenummer = '  '), 'varelinjer[0].varenummer'],
    ['gyldigt telefonnummer', (d) => (d.kundeTelefon = '1234'), 'kundeTelefon'],
  ])('accept 3: afvises uden %s, og der sendes ingen forespørgsel', async (_, aendring, felt) => {
    const data = gyldig();
    aendring(data);
    const svar = await roskilde.post('/api/kundesedler').send(data);

    expect(svar.status).toBe(400);
    expect(svar.body.fejl).toBeDefined();
    expect(svar.body.felter.map((f) => f.felt)).toContain(felt);
    expect(await antalRaekker('kundeseddel')).toBe(0);
    expect(await antalRaekker('notifikation')).toBe(0);
  });

  test('alle manglende felter vises på én gang (FR-011)', async () => {
    const svar = await roskilde.post('/api/kundesedler').send({ varelinjer: [{}] });
    expect(svar.status).toBe(400);
    const felter = svar.body.felter.map((f) => f.felt);
    expect(felter).toEqual(
      expect.arrayContaining([
        'initialer',
        'kundeNavn',
        'kundeTelefon',
        'varelinjer[0].kategori',
        'varelinjer[0].varenummer',
        'varelinjer[0].varenavn',
      ])
    );
  });

  test('SC-006: alle kundesedler uden varenummer eller initialer afvises', async () => {
    const udenVarenummer = gyldig();
    delete udenVarenummer.varelinjer[0].varenummer;
    const udenInitialer = gyldig();
    delete udenInitialer.initialer;
    for (const data of [udenVarenummer, udenInitialer]) {
      expect((await roskilde.post('/api/kundesedler').send(data)).status).toBe(400);
    }
  });

  test('accept 4: kundesedlen viser oprettende butik, initialer og tidspunkt', async () => {
    const oprettet = await roskilde.post('/api/kundesedler').send(gyldig());
    const svar = await roskilde.get(`/api/kundesedler/${oprettet.body.id}`);

    expect(svar.status).toBe(200);
    expect(svar.body.oprettendeButik.navn).toBe('Roskilde');
    expect(svar.body.initialer).toBe('MJ');
    expect(new Date(svar.body.oprettet).toString()).not.toBe('Invalid Date');
  });

  test('den oprettende butik tages fra sessionen, ikke fra request-body (FR-029)', async () => {
    const data = { ...gyldig(), oprettendeButikId: 1 };
    const svar = await roskilde.post('/api/kundesedler').send(data);
    expect(svar.body.oprettendeButik.kode).toBe('RO');
  });

  test('en anden butik kan ikke se kundesedlen (403), og en ukendt giver 404', async () => {
    const oprettet = await roskilde.post('/api/kundesedler').send(gyldig());
    const vejle = await logPaaSom('VE');
    expect((await vejle.get(`/api/kundesedler/${oprettet.body.id}`)).status).toBe(403);
    expect((await roskilde.get('/api/kundesedler/999999')).status).toBe(404);
  });

  test('ledelsen kan ikke oprette kundesedler (FR-003)', async () => {
    const ledelse = await logPaaSom('LEDELSE');
    expect((await ledelse.post('/api/kundesedler').send(gyldig())).status).toBe(403);
  });
});
