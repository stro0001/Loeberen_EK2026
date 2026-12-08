// LOGIKLAG / business: danske SMS-skabeloner (T077, research R10, FR-024)
const MAKS = 640; // samme grænse som SMS-udbyderen

const beskriv = (v) => {
  const detaljer = [v.stoerrelse, v.farve].filter(Boolean).join(', ');
  return `${v.antal > 1 ? `${v.antal} x ` : ''}${v.varenavn}${detaljer ? ` (${detaljer})` : ''}`;
};
const liste = (varer) => varer.map(beskriv).join(', ');
const kort = (t) => (t.length > MAKS ? `${t.slice(0, MAKS - 1)}…` : t);
const hilsen = (navn) => (navn ? `Hej ${navn}.` : 'Hej.');

// "A", "A og B", "A, B og C"
const varenavne = (varer) => {
  const navne = varer.map((v) => v.varenavn);
  return navne.length > 1 ? `${navne.slice(0, -1).join(', ')} og ${navne.at(-1)}` : navne[0] || '';
};

function afhentning({ kundeNavn, butikNavn, varer }) {
  return kort(
    `${hilsen(kundeNavn)}\n` +
      `Så er ${varenavne(varer)} kommet hjem til dig. Klar til afhentning her i butikken. God dag.\n` +
      `Mvh Løberen ${butikNavn}`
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
