// LOGIKLAG / business: danske SMS-skabeloner (T077, research R10, FR-024)
const MAKS = 640; // samme grænse som SMS-udbyderen

const beskriv = (v) => {
  const detaljer = [v.stoerrelse, v.farve].filter(Boolean).join(', ');
  return `${v.antal > 1 ? `${v.antal} x ` : ''}${v.varenavn}${detaljer ? ` (${detaljer})` : ''}`;
};
const liste = (varer) => varer.map(beskriv).join(', ');
const kort = (t) => (t.length > MAKS ? `${t.slice(0, MAKS - 1)}…` : t);
const hilsen = (navn) => (navn ? `Hej ${navn}.` : 'Hej.');

function afhentning({ kundeNavn, butikNavn, varer }) {
  return kort(
    `${hilsen(kundeNavn)} Din bestilling er klar til afhentning i Løberen ${butikNavn}: ${liste(varer)}. ` +
      'Venlig hilsen Løberen'
  );
}

function ikkeTilgaengelig({ kundeNavn, butikNavn, varer }) {
  return kort(`${hilsen(kundeNavn)} Vi kunne desværre ikke skaffe: ${liste(varer)}. Venlig hilsen Løberen ${butikNavn}`);
}

function afslag({ kundeNavn, butikNavn }) {
  return kort(
    `${hilsen(kundeNavn)} Vi kunne desværre ikke skaffe de varer, du har bestilt. Venlig hilsen Løberen ${butikNavn}`
  );
}

module.exports = { afhentning, ikkeTilgaengelig, afslag, beskriv };
