// PRÆSENTATIONSLAG: felter der passer til varens kategori (T050, US3, FR-006, FR-010c)
// Løbesko og løbetøj: størrelse og køn som knapper, valgfri farve. Tilbehør: en fri note.
// På mobil vises størrelsen som en dropdown i stedet for knapper (de to holdes i sync).
// Listerne er de samme som i backend (business/varelinjeValidering.js).

export const STOERRELSER_LOEBETOEJ = ['XS', 'S', 'M', 'L', 'XL'];
export const STOERRELSER_LOEBESKO = [];
for (let n = 4; n <= 15; n += 0.5) STOERRELSER_LOEBESKO.push(`US ${String(n).replace('.', ',')}`);

export const KOEN = [
  ['herre', 'Herre'],
  ['dame', 'Dame'],
  ['unisex', 'Unisex'],
  ['junior', 'Junior'],
];

// Felt-wrapper. data-navn bruges til at give feltet navnet varelinjer[i].<navn>, så fejl fra backend kan markeres.
function felt(navn, etiket, kontrol, { valgfri = false, krav = false } = {}) {
  const div = document.createElement('div');
  div.className = 'felt';
  div.dataset.navn = navn;
  const label = document.createElement('div');
  label.className = 'etiket';
  label.textContent = etiket;
  if (krav) label.append(Object.assign(document.createElement('span'), { className: 'krav', textContent: ' *' }));
  if (valgfri) label.append(Object.assign(document.createElement('span'), { className: 'valgfri', textContent: ' (valgfri)' }));
  div.append(label, kontrol);
  return div;
}

// En række radioknapper, der ligner chips. Navnet skal være unikt pr. vare.
function valggruppe(noegle, gruppenavn, valg) {
  const gruppe = document.createElement('div');
  gruppe.className = 'valggruppe';
  gruppe.setAttribute('role', 'radiogroup');
  for (const [vaerdi, tekst] of valg) {
    const label = document.createElement('label');
    label.className = 'valg';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = gruppenavn;
    input.value = vaerdi;
    input.dataset.noegle = noegle;
    const span = document.createElement('span');
    span.textContent = tekst;
    label.append(input, span);
    gruppe.append(label);
  }
  return gruppe;
}

// Størrelse: knapper til store skærme + en dropdown til mobil. Knapperne er det, der læses.
function stoerrelseVaelger(uid, valg) {
  const wrapper = document.createElement('div');
  const knapper = valggruppe('stoerrelse', `str-${uid}`, valg);
  const select = document.createElement('select');
  select.className = 'valg-mobil';
  select.setAttribute('aria-label', 'Størrelse');
  select.append(new Option('Vælg størrelse …', ''));
  for (const [vaerdi, tekst] of valg) select.append(new Option(tekst, vaerdi));
  select.addEventListener('change', () => {
    knapper.querySelectorAll('input').forEach((r) => { r.checked = r.value === select.value; });
    knapper.dispatchEvent(new Event('change', { bubbles: true }));
  });
  knapper.addEventListener('change', () => {
    select.value = knapper.querySelector('input:checked')?.value ?? '';
  });
  wrapper.append(knapper, select);
  return wrapper;
}

function tekstfelt(noegle, maks, pladsholder = '') {
  const input = document.createElement('input');
  input.maxLength = maks;
  input.placeholder = pladsholder;
  input.autocomplete = 'off';
  input.dataset.noegle = noegle;
  return input;
}

// Viser kun felterne for den valgte kategori. Alt andet fjernes, så der aldrig sendes en størrelse,
// der ikke passer til kategorien (edge case om skift af kategori).
export function visFelter(kategori, container, uid) {
  container.replaceChildren();
  if (kategori === 'loebesko' || kategori === 'loebetoej') {
    const sko = kategori === 'loebesko';
    const stoerrelser = sko ? STOERRELSER_LOEBESKO : STOERRELSER_LOEBETOEJ;
    container.append(
      felt('stoerrelse', sko ? 'Størrelse (US)' : 'Størrelse',
        stoerrelseVaelger(uid, stoerrelser.map((s) => [s, sko ? s.replace('US ', '') : s])), { krav: true }),
      felt('koen', 'Køn', valggruppe('koen', `koen-${uid}`, KOEN), { krav: true }),
      felt('farve', 'Farve', tekstfelt('farve', 50, 'Fx sort/hvid'), { valgfri: true })
    );
  } else if (kategori === 'tilbehoer') {
    container.append(
      felt('note', 'Note', tekstfelt('note', 255, 'Fx farve, størrelse eller "one size"'), { valgfri: true })
    );
  }
}
