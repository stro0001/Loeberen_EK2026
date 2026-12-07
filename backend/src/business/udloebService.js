// LOGIKLAG / business: automatisk udløb efter 5 døgn (T087, US11, FR-025, SC-005, research R9)
// Åbne varer, hvor kundesedlens frist er passeret, bliver udløbet. Varer med et ja røres ikke.
const { medTransaktion } = require('../persistence/db');
const varelinjeRepository = require('../persistence/varelinjeRepository');
const kundeseddelRepository = require('../persistence/kundeseddelRepository');
const notifikationRepository = require('../persistence/notifikationRepository');
const smsService = require('./smsService');
const { beskriv } = require('./smsTekster');

async function koer(nu) {
  const varer = await varelinjeRepository.hentAabneMedFristFoer(nu);
  const beroerte = new Set();

  for (const vare of varer) {
    const udloeb = await medTransaktion(async (conn) => {
      // Betinget: er varen blevet besvaret i mellemtiden, sker der intet
      const opdateret = await varelinjeRepository.saetStatus(conn, vare.id, 'aaben', 'udloebet', nu);
      if (opdateret === 0) return false;
      const kundeseddel = await kundeseddelRepository.hentVedId(vare.kundeseddelId, conn);
      await notifikationRepository.opret(conn, {
        butikId: kundeseddel.oprettendeButikId,
        type: 'status_aendret',
        kundeseddelId: vare.kundeseddelId,
        varelinjeId: vare.id,
        tekst: `${beskriv(vare)} er udløbet uden et ja`.slice(0, 255),
        oprettet: nu,
      });
      return true;
    });
    if (udloeb) beroerte.add(vare.kundeseddelId);
  }

  // Kunden får besked efter SMS-reglerne (FR-020 til FR-023)
  for (const kundeseddelId of beroerte) {
    try {
      await smsService.vurderAutomatiskSms(kundeseddelId, nu);
    } catch (fejl) {
      console.error(`Automatisk SMS for kundeseddel ${kundeseddelId} fejlede:`, fejl.message);
    }
  }

  return { kundesedler: [...beroerte] };
}

module.exports = { koer };
