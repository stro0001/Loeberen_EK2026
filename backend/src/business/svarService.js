// LOGIKLAG / business: svar på en vare
// T053 (US5): ja/nej pr. vare, første ja vinder. T062 (US6): 6 x nej = ikke tilgængelig.
// T084 (US10): automatisk afslags-SMS, når en vare bliver ikke tilgængelig.
// FR-013 til FR-015, FR-017, FR-029, edge cases om samtidige ja og svar på udløbne varer.
const { medTransaktion } = require('../persistence/db');
const butikRepository = require('../persistence/butikRepository');
const kundeseddelRepository = require('../persistence/kundeseddelRepository');
const varelinjeRepository = require('../persistence/varelinjeRepository');
const svarRepository = require('../persistence/svarRepository');
const notifikationRepository = require('../persistence/notifikationRepository');
const smsService = require('./smsService');
const { hentButikOpslag, varelinjeTilVisning } = require('./visning');
const { beskriv } = require('./smsTekster');
const { IkkeFundetFejl, IngenAdgangFejl, KonfliktFejl, ValideringsFejl } = require('./fejl');

const KONFLIKT = {
  afventer_modtagelse: 'Varen sendes allerede af en anden butik',
  modtaget: 'Varen sendes allerede af en anden butik',
  ikke_tilgaengelig: 'Varen er markeret som ikke tilgængelig',
  udloebet: 'Varen er udløbet, så den kan ikke længere besvares',
};

async function svar(bruger, varelinjeId, { svar: valg, kommentar } = {}, nu) {
  if (!['ja', 'nej'].includes(valg)) {
    throw new ValideringsFejl([{ felt: 'svar', besked: 'Vælg ja eller nej' }]);
  }
  const vare = await varelinjeRepository.hentVedId(varelinjeId);
  if (!vare) throw new IkkeFundetFejl('Varen findes ikke');
  const kundeseddel = await kundeseddelRepository.hentVedId(vare.kundeseddelId);
  if (kundeseddel.oprettendeButikId === bruger.butikId) {
    throw new IngenAdgangFejl('Din butik har selv oprettet forespørgslen og kan ikke svare på den');
  }
  const antalAndreButikker = (await butikRepository.hentAlle()).length - 1; // 6

  const blevIkkeTilgaengelig = await medTransaktion(async (conn) => {
    // Låsen sikrer, at samtidige svar på samme vare behandles ét ad gangen
    const laast = await varelinjeRepository.laasVedId(conn, varelinjeId);
    if (laast.status !== 'aaben') throw new KonfliktFejl(KONFLIKT[laast.status]);

    try {
      await svarRepository.opret(conn, {
        varelinjeId,
        butikId: bruger.butikId,
        svar: valg,
        kommentar: typeof kommentar === 'string' && kommentar.trim() ? kommentar.trim() : null,
        tidspunkt: nu,
      });
    } catch (fejl) {
      if (fejl.code === 'ER_DUP_ENTRY') throw new KonfliktFejl('Din butik har allerede svaret på denne vare');
      throw fejl;
    }

    if (valg === 'ja') {
      // Første ja vinder (research R5)
      const opdateret = await varelinjeRepository.saetStatusHvisAaben(
        conn,
        varelinjeId,
        'afventer_modtagelse',
        bruger.butikId,
        nu
      );
      if (opdateret === 0) throw new KonfliktFejl(KONFLIKT.afventer_modtagelse);
      await notifikationRepository.opret(conn, {
        butikId: kundeseddel.oprettendeButikId,
        type: 'status_aendret',
        kundeseddelId: kundeseddel.id,
        varelinjeId,
        tekst: `${bruger.butik.navn} sender ${beskriv(laast)}`.slice(0, 255),
        oprettet: nu,
      });
      return false;
    }

    // US6: når alle andre butikker har sagt nej, er varen straks ikke tilgængelig (FR-015)
    const antalNej = await svarRepository.taelNej(conn, varelinjeId);
    if (antalNej < antalAndreButikker) return false;
    const opdateret = await varelinjeRepository.saetStatus(conn, varelinjeId, 'aaben', 'ikke_tilgaengelig', nu);
    if (opdateret === 0) return false;
    await notifikationRepository.opret(conn, {
      butikId: kundeseddel.oprettendeButikId,
      type: 'status_aendret',
      kundeseddelId: kundeseddel.id,
      varelinjeId,
      tekst: `${beskriv(laast)} er ikke tilgængelig i nogen butik`.slice(0, 255),
      oprettet: nu,
    });
    return true;
  });

  // US10: er alle varer nu afgjort uden nogen modtaget, får kunden automatisk en afslags-SMS
  if (blevIkkeTilgaengelig) {
    try {
      await smsService.vurderAutomatiskSms(kundeseddel.id, nu);
    } catch (fejl) {
      console.error('Automatisk SMS fejlede:', fejl.message);
    }
  }

  const butikker = await hentButikOpslag();
  const opdateretVare = await varelinjeRepository.hentVedId(varelinjeId);
  return varelinjeTilVisning(opdateretVare, butikker, await svarRepository.hentForVarelinje(varelinjeId));
}

module.exports = { svar };
