// PRÆSENTATIONSLAG: felter der passer til varens kategori (T050, US3, FR-006, FR-010c)
// Løbesko og løbetøj: størrelse, køn og valgfri farve. Tilbehør: en fri note.
// Listerne er de samme som i backend (business/varelinjeValidering.js).

export const STOERRELSER_LOEBETOEJ = ['XS', 'S', 'M', 'L', 'XL'];
export const STOERRELSER_LOEBESKO = [];
for (let n = 4; n <= 15; n += 0.5) STOERRELSER_LOEBESKO.push(`US ${String(n).replace('.', ',')}`);

const KOEN = [
  ['herre', 'Herre'],
  ['dame', 'Dame'],
  ['unisex', 'Unisex'],
];

function felt(index, navn, etiket, kontrol) {
  const div = document.createElement('div');
  div.className = 'felt';
  div.dataset.felt = `varelinjer[${index}].${navn}`;
  const label = document.createElement('label');
  label.textContent = etiket;
  kontrol.name = navn;
  div.append(label, kontrol);
  return div;
}

function vaelger(foerste, valg) {
  const select = document.createElement('select');
  select.append(new Option(foerste, ''));
  for (const [vaerdi, tekst] of valg) select.append(new Option(tekst, vaerdi));
  return select;
}

function tekstfelt(maks, pladsholder = '') {
  const input = document.createElement('input');
  input.maxLength = maks;
  input.placeholder = pladsholder;
  input.autocomplete = 'off';
  return input;
}

// Viser kun felterne for den valgte kategori. Alt andet fjernes, så der aldrig sendes en størrelse,
// der ikke passer til kategorien (edge case om skift af kategori).
export function visFelter(kategori, container, index) {
  container.replaceChildren();
  if (kategori === 'loebesko' || kategori === 'loebetoej') {
    const stoerrelser = kategori === 'loebesko' ? STOERRELSER_LOEBESKO : STOERRELSER_LOEBETOEJ;
    const raekke = document.createElement('div');
    raekke.className = 'raekke';
    raekke.append(
      felt(index, 'stoerrelse', kategori === 'loebesko' ? 'Størrelse (US)' : 'Størrelse',
        vaelger('Vælg størrelse …', stoerrelser.map((s) => [s, s]))),
      felt(index, 'koen', 'Køn', vaelger('Vælg køn …', KOEN)),
      felt(index, 'farve', 'Farve (valgfri)', tekstfelt(50))
    );
    container.append(raekke);
  } else if (kategori === 'tilbehoer') {
    container.append(felt(index, 'note', 'Note (valgfri)', tekstfelt(255, 'Fx farve eller "one size"')));
  }
}
