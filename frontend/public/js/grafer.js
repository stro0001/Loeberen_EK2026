// PRÆSENTATIONSLAG: vandrette søjlediagrammer til ledelsens nøgletal.
// Én serie pr. graf i Løberen-rød. Er en butik valgt, fremhæves den i rød og resten bliver grå.
// Tekst sættes altid med textContent. Værdien står ved søjlens ende, og tooltip virker ved hover og tastatur.

const tal = (n) => n.toLocaleString('da-DK');

let tip = null;

function visTip(e, raekke, enhed) {
  tip ??= document.getElementById('grafTip');
  if (!tip) return;
  const vaerdi = document.createElement('strong');
  vaerdi.textContent = `${tal(raekke.vaerdi)} ${enhed}`;
  const navn = document.createElement('span');
  navn.textContent = raekke.etiket + (raekke.undertekst ? ` · ${raekke.undertekst.replace(/\n/g, ' · ')}` : '');
  tip.replaceChildren(vaerdi, navn);
  tip.hidden = false;
  // Ved mus følger tip'et markøren, ved tastatur står det over søjlen
  const r = e.type === 'focus' ? e.currentTarget.getBoundingClientRect() : null;
  const x = r ? r.left + r.width / 2 : e.clientX;
  const y = r ? r.top : e.clientY;
  tip.style.left = `${Math.min(x + 12, window.innerWidth - tip.offsetWidth - 8)}px`;
  tip.style.top = `${y - tip.offsetHeight - 10}px`;
}

function skjulTip() {
  if (tip) tip.hidden = true;
}

// raekker: [{ etiket, undertekst?, vaerdi, fremhaev? }]
// enhed: fx "sendte varer" (bruges i tooltip og skærmlæser-tekst)
export function soejlediagram(container, raekker, { enhed = '', tomTekst = 'Ingen data i perioden.' } = {}) {
  const maks = Math.max(0, ...raekker.map((r) => r.vaerdi));
  if (!raekker.length || maks === 0) {
    const tom = document.createElement('p');
    tom.className = 'diskret';
    tom.textContent = tomTekst;
    container.replaceChildren(tom);
    return;
  }
  const emfase = raekker.some((r) => r.fremhaev);

  container.replaceChildren(...raekker.map((r) => {
    const raekke = document.createElement('div');
    raekke.className = `graf-raekke${r.fremhaev ? ' graf-raekke--valgt' : ''}`;

    const etiket = document.createElement('div');
    etiket.className = 'graf-etiket';
    etiket.textContent = r.etiket;
    if (r.undertekst) {
      const under = document.createElement('small');
      under.textContent = r.undertekst;
      etiket.append(under);
    }

    const spor = document.createElement('div');
    spor.className = 'graf-spor';
    const soejle = document.createElement('div');
    soejle.className = `graf-soejle${emfase && !r.fremhaev ? ' graf-soejle--graa' : ''}`;
    soejle.style.width = `${(r.vaerdi / maks) * 100}%`;
    soejle.tabIndex = 0;
    soejle.setAttribute('role', 'img');
    soejle.setAttribute('aria-label', `${r.etiket}: ${tal(r.vaerdi)} ${enhed}`);
    for (const type of ['pointerenter', 'pointermove', 'focus']) soejle.addEventListener(type, (e) => visTip(e, r, enhed));
    for (const type of ['pointerleave', 'blur']) soejle.addEventListener(type, skjulTip);
    const vaerdi = document.createElement('span');
    vaerdi.className = 'graf-vaerdi';
    vaerdi.textContent = tal(r.vaerdi);
    spor.append(soejle, vaerdi);

    raekke.append(etiket, spor);
    return raekke;
  }));
}

const SVG = 'http://www.w3.org/2000/svg';
const svgEl = (navn, attr = {}) => {
  const e = document.createElementNS(SVG, navn);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v);
  return e;
};

// Cirkeldiagram. dele: [{ etiket, vaerdi, farve }]. Farverne er valideret for farveblindhed
// (rød/sort/grå). Procent står i stykket, og forklaringen ved siden af giver navn, antal og procent,
// så farven aldrig er det eneste, der skiller stykkerne ad.
export function cirkeldiagram(container, dele, { enhed = '', tomTekst = 'Ingen data i perioden.' } = {}) {
  const iAlt = dele.reduce((a, d) => a + d.vaerdi, 0);
  if (!iAlt) {
    const tom = document.createElement('p');
    tom.className = 'diskret';
    tom.textContent = tomTekst;
    container.replaceChildren(tom);
    return;
  }

  // Procenter, der altid giver 100 i alt (største rest får det ekstra point)
  const raa = dele.map((d) => (d.vaerdi / iAlt) * 100);
  const pct = raa.map(Math.floor);
  const rest = 100 - pct.reduce((a, b) => a + b, 0);
  raa.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).slice(0, rest).forEach(([, i]) => { pct[i] += 1; });
  const procentFor = (d) => pct[dele.indexOf(d)];

  const R = 90;
  const C = 100;
  const svg = svgEl('svg', { viewBox: '0 0 200 200', class: 'cirkel', role: 'group', 'aria-label': `Fordeling af ${tal(iAlt)} ${enhed}` });
  let start = -Math.PI / 2; // start kl. 12
  for (const d of dele) {
    if (!d.vaerdi) continue;
    const vinkel = (d.vaerdi / iAlt) * Math.PI * 2;
    const slut = start + vinkel;
    let stykke;
    if (d.vaerdi === iAlt) {
      stykke = svgEl('circle', { cx: C, cy: C, r: R });
    } else {
      const p = (v) => `${C + R * Math.cos(v)} ${C + R * Math.sin(v)}`;
      stykke = svgEl('path', { d: `M ${C} ${C} L ${p(start)} A ${R} ${R} 0 ${vinkel > Math.PI ? 1 : 0} 1 ${p(slut)} Z` });
    }
    stykke.setAttribute('fill', d.farve);
    stykke.setAttribute('class', 'cirkel__stykke');
    stykke.setAttribute('tabindex', '0');
    stykke.setAttribute('role', 'img');
    stykke.setAttribute('aria-label', `${d.etiket}: ${tal(d.vaerdi)} ${enhed}, ${procentFor(d)} %`);
    const r = { etiket: d.etiket, undertekst: `${procentFor(d)} %`, vaerdi: d.vaerdi };
    for (const type of ['pointerenter', 'pointermove', 'focus']) stykke.addEventListener(type, (e) => visTip(e, r, enhed));
    for (const type of ['pointerleave', 'blur']) stykke.addEventListener(type, skjulTip);
    svg.append(stykke);

    // Procent inde i stykket, kun hvis der er plads (mindst ca. 8 %)
    if (d.vaerdi / iAlt >= 0.08) {
      const midt = start + vinkel / 2;
      const afstand = d.vaerdi === iAlt ? 0 : R * 0.62;
      const tekst = svgEl('text', {
        x: C + afstand * Math.cos(midt), y: C + afstand * Math.sin(midt),
        class: 'cirkel__procent', 'text-anchor': 'middle', 'dominant-baseline': 'central', 'aria-hidden': 'true',
      });
      tekst.textContent = `${procentFor(d)} %`;
      svg.append(tekst);
    }
    start = slut;
  }

  const forklaring = document.createElement('ul');
  forklaring.className = 'cirkel-forklaring';
  for (const d of dele) {
    const li = document.createElement('li');
    const prik = document.createElement('span');
    prik.className = 'cirkel-forklaring__prik';
    prik.style.background = d.farve;
    const navn = document.createElement('span');
    navn.textContent = d.etiket;
    const antal = document.createElement('strong');
    antal.textContent = tal(d.vaerdi);
    const pct = document.createElement('span');
    pct.className = 'diskret';
    pct.textContent = `${procentFor(d)} %`;
    li.append(prik, navn, antal, pct);
    forklaring.append(li);
  }
  const total = document.createElement('li');
  total.className = 'cirkel-forklaring__total';
  const tNavn = document.createElement('span');
  tNavn.textContent = 'I alt';
  const tAntal = document.createElement('strong');
  tAntal.textContent = tal(iAlt);
  total.append(document.createElement('span'), tNavn, tAntal, document.createElement('span'));
  forklaring.append(total);

  const ramme = document.createElement('div');
  ramme.className = 'cirkel-ramme';
  ramme.append(svg, forklaring);
  container.replaceChildren(ramme);
}

// Lodret søjlediagram. raekker: [{ etiket, undertekst?, vaerdi }]. Værdien står på toppen af søjlen.
export function lodretSoejlediagram(container, raekker, { enhed = '', tomTekst = 'Ingen data i perioden.' } = {}) {
  const maks = Math.max(0, ...raekker.map((r) => r.vaerdi));
  if (!raekker.length || maks === 0) {
    const tom = document.createElement('p');
    tom.className = 'diskret';
    tom.textContent = tomTekst;
    container.replaceChildren(tom);
    return;
  }
  const gitter = document.createElement('div');
  gitter.className = 'lodret';
  gitter.style.setProperty('--antal', raekker.length);
  for (const r of raekker) {
    const kol = document.createElement('div');
    kol.className = 'lodret__kolonne';
    const vaerdi = document.createElement('span');
    vaerdi.className = 'graf-vaerdi';
    vaerdi.textContent = tal(r.vaerdi);
    const soejle = document.createElement('div');
    soejle.className = 'lodret__soejle';
    soejle.style.height = `${(r.vaerdi / maks) * 100}%`;
    soejle.tabIndex = 0;
    soejle.setAttribute('role', 'img');
    soejle.setAttribute('aria-label', `${r.etiket}${r.undertekst ? `, ${r.undertekst.replace(/\n/g, ', ')}` : ''}: ${tal(r.vaerdi)} ${enhed}`);
    for (const type of ['pointerenter', 'pointermove', 'focus']) soejle.addEventListener(type, (e) => visTip(e, r, enhed));
    for (const type of ['pointerleave', 'blur']) soejle.addEventListener(type, skjulTip);
    const omraade = document.createElement('div');
    omraade.className = 'lodret__omraade';
    omraade.append(vaerdi, soejle);
    const etiket = document.createElement('div');
    etiket.className = 'lodret__etiket';
    const navn = document.createElement('strong');
    navn.textContent = r.etiket;
    etiket.append(navn);
    if (r.undertekst) {
      const under = document.createElement('small');
      under.textContent = r.undertekst;
      etiket.append(under);
    }
    kol.append(omraade, etiket);
    gitter.append(kol);
  }
  container.replaceChildren(gitter);
}
