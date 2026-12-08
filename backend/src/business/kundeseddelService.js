// LOGIKLAG / business: kundesedler (T044 US2, T068 US7, FR-004, FR-012, FR-018, FR-029)
const { medTransaktion } = require('../persistence/db');
const butikRepository = require('../persistence/butikRepository');
const kundeseddelRepository = require('../persistence/kundeseddelRepository');
const varelinjeRepository = require('../persistence/varelinjeRepository');
const vareRepository = require('../persistence/vareRepository');
const svarRepository = require('../persistence/svarRepository');
const notifikationRepository = require('../persistence/notifikationRepository');
const smsBeskedRepository = require('../persistence/smsBeskedRepository');
const { validerKundeseddel } = require('./varelinjeValidering');
const { hentButikOpslag, kundeseddelTilVisning } = require('./visning');
const { IkkeFundetFejl, IngenAdgangFejl } = require('./fejl');

const FRIST_DOEGN = 5; // FR-025
const DAG_MS = 24 * 60 * 60 * 1000;

function notifikationsTekst(butikNavn, varelinjer) {
  const varer = varelinjer.map((v) => v.varenavn).join(', ');
  const antal = varelinjer.length === 1 ? '1 vare' : `${varelinjer.length} varer`;
  return `Ny forespørgsel fra ${butikNavn}: ${antal} (${varer})`.slice(0, 255);
}

// Opretter kundesedlen og sender forespørgslen til de 6 andre butikker i én transaktion
async function opret(bruger, data, nu) {
  const kundeseddel = validerKundeseddel(data);
  const oprettendeButikId = bruger.butikId; // fra sessionen, aldrig fra request-body (FR-029)
  const andreButikker = (await butikRepository.hentAlle()).filter((b) => b.id !== oprettendeButikId);

  const id = await medTransaktion(async (conn) => {
    const kundeseddelId = await kundeseddelRepository.opret(conn, {
      oprettendeButikId,
      initialer: kundeseddel.initialer,
      kundeNavn: kundeseddel.kundeNavn,
      kundeTelefon: kundeseddel.kundeTelefon,
      oprettet: nu,
      frist: new Date(nu.getTime() + FRIST_DOEGN * DAG_MS),
    });

    for (const varelinje of kundeseddel.varelinjer) {
      // Varekataloget (FR-011b): et kendt varenummer beholder sit gemte navn, et nyt huskes
      varelinje.varenavn = await vareRepository.sikr(conn, {
        varenummer: varelinje.varenummer, varenavn: varelinje.varenavn, butikId: oprettendeButikId, tid: nu,
      });
      await varelinjeRepository.opret(conn, { ...varelinje, kundeseddelId }); // status = 'aaben' (standard)
    }

    const tekst = notifikationsTekst(bruger.butik.navn, kundeseddel.varelinjer);
    await notifikationRepository.opretForMange(
      conn,
      andreButikker.map((butik) => ({
        butikId: butik.id,
        type: 'ny_forespoergsel',
        kundeseddelId,
        tekst,
        oprettet: nu,
      }))
    );
    return kundeseddelId;
  });

  return hent(bruger, id);
}

// Samler kundesedlen med varelinjer, svar og SMS'er i formatet Kundeseddel
async function byggVisning(kundeseddel) {
  const butikker = await hentButikOpslag();
  const varelinjer = await Promise.all(
    kundeseddel.varelinjer.map(async (v) => ({ ...v, svar: await svarRepository.hentForVarelinje(v.id) }))
  );
  const sms = await smsBeskedRepository.hentForKundeseddel(kundeseddel.id);
  return kundeseddelTilVisning(kundeseddel, butikker, varelinjer, sms);
}

// Kun egen butiks kundesedler
async function hent(bruger, id) {
  const kundeseddel = await kundeseddelRepository.hentVedId(id);
  if (!kundeseddel) throw new IkkeFundetFejl('Kundesedlen findes ikke');
  if (kundeseddel.oprettendeButikId !== bruger.butikId) {
    throw new IngenAdgangFejl('Du kan kun se din egen butiks kundesedler');
  }
  return byggVisning(kundeseddel);
}

// US7 (T068): egne kundesedler, nyeste først, med status, afsender, svar og SMS'er pr. vare (FR-018).
// status: 'aaben' = ikke afsluttet, 'afsluttet' = afsluttet, udeladt = alle
async function hentEgne(bruger, status) {
  let kundesedler = await kundeseddelRepository.hentForButik(bruger.butikId);
  if (status === 'aaben') kundesedler = kundesedler.filter((k) => !k.afsluttet);
  if (status === 'afsluttet') kundesedler = kundesedler.filter((k) => k.afsluttet);
  return Promise.all(
    kundesedler.map(async (k) => {
      k.varelinjer = await varelinjeRepository.hentForKundeseddel(k.id);
      return byggVisning(k);
    })
  );
}

module.exports = { opret, hent, hentEgne };
