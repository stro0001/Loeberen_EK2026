// PRÆSENTATIONSLAG: butikssiden (redesign). Frontend taler kun med backend via /api (constitution 3.1).
// Én side med fem visninger, der skiftes med #adressen:
//   #oversigt          forside med genveje og status (US7)
//   #ny                ny kundeseddel: kunde én gang + én eller flere varer (US2, US3, US4)
//   #udgaaende[/filter] jeres forespørgsler til de andre butikker (US7, US8, US9, US10)
//   #indgaaende        de andre butikkers forespørgsler til jer (US5, US6)
//   #sag/<id>[/<vare>] følg én vare fra kundeseddel til kunden har hentet den (US7, US8, US9, US10)
// Overskriften på alle kort er varenavnet – kunden står under.
import { api, ApiFejl } from './api.js';
import { visFelter } from './kategoriFelter.js';
import { ikon } from './ikoner.js';

const OPDATERING_MS = 20000; // research R11: synligt inden for 1 minut (SC-003, SC-004)

const KATEGORI_TEKST = { loebesko: 'Løbesko', loebetoej: 'Løbetøj', tilbehoer: 'Tilbehør' };
const KOEN_TEKST = { herre: 'Herre', dame: 'Dame', unisex: 'Unisex', junior: 'Junior' };
const SMS_TYPE_TEKST = {
  afhentning: 'Klar til afhentning',
  ikke_tilgaengelig: 'Varer der ikke kunne skaffes',
  afslag: 'Ingen varer kunne skaffes',
};
const FILTRE = [
  ['aktive', 'Alle aktive'],
  ['afventer', 'Afventer svar'],
  ['paavej', 'På vej til jer'],
  ['klar', 'Modtaget'],
  ['afhentning', 'Afventer kundeafhentning'],
  ['afsluttet', 'Afsluttet'],
];

const tilstand = {
  session: null,
  butikker: [],
  kundesedler: [],
  forespoergsler: [],
  filter: 'aktive',
  soeg: '',
};

// ---------- Hjælpere ----------

// Bygger et element. Tekst sættes altid med textContent, så data aldrig tolkes som HTML.
function el(tag, egenskaber = {}, ...boern) {
  const e = document.createElement(tag);
  for (const [noegle, vaerdi] of Object.entries(egenskaber)) {
    if (vaerdi === undefined || vaerdi === null || vaerdi === false) continue;
    if (noegle === 'tekst') e.textContent = vaerdi;
    else if (noegle === 'klasse') e.className = vaerdi;
    else if (noegle.startsWith('on')) e.addEventListener(noegle.slice(2), vaerdi);
    else e.setAttribute(noegle, vaerdi === true ? '' : vaerdi);
  }
  for (const barn of boern.flat()) if (barn !== null && barn !== undefined && barn !== false) e.append(barn);
  return e;
}

function indsaetIkoner(rod = document) {
  rod.querySelectorAll('[data-ikon]').forEach((e) => {
    if (e.querySelector('svg')) return;
    const stoerrelse = e.classList.contains('hkort__ikon') ? 24 : e.classList.contains('dialog__ikon') ? 30 : 18;
    e.prepend(ikon(e.dataset.ikon, stoerrelse));
  });
}

const tidspunkt = (iso) => (iso ? new Date(iso).toLocaleString('da-DK', { dateStyle: 'short', timeStyle: 'short' }) : '');
const dato = (iso) => new Date(iso).toLocaleDateString('da-DK', { day: 'numeric', month: 'short' });
const klokken = (iso) => new Date(iso).toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });

function siden(iso) {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 1) return 'lige nu';
  if (min < 60) return `for ${min} min siden`;
  const timer = Math.round(min / 60);
  if (timer < 24) return `for ${timer} ${timer === 1 ? 'time' : 'timer'} siden`;
  if (timer < 48) return `i går kl. ${klokken(iso)}`;
  return dato(iso);
}

function fristTekst(iso) {
  const dage = Math.ceil((new Date(iso) - Date.now()) / 86400000);
  if (dage < 0) return 'fristen er udløbet';
  if (dage === 0) return 'udløber i dag';
  if (dage === 1) return 'udløber i morgen';
  return `udløber om ${dage} dage`;
}

function detaljer(v, { kategori = true } = {}) {
  return [
    `Stylenr. ${v.stylenr}`,
    v.stoerrelse,
    KOEN_TEKST[v.koen],
    v.farve,
    v.note,
    kategori ? KATEGORI_TEKST[v.kategori] : null,
    v.antal > 1 ? `${v.antal} stk.` : null,
  ].filter(Boolean).join(' · ');
}

const fornavn = (navn) => (navn || '').trim().split(/\s+/)[0] || '';

function visFejlboks(boks, besked) {
  boks.textContent = besked;
  boks.hidden = !besked;
}

const andreButikker = () =>
  tilstand.butikker.filter((b) => b.id !== tilstand.session.butik.id && b.kode !== tilstand.session.butik.kode);

// ---------- Forløbet for én vare (de 6 trin) ----------
// 1 oprettet · 2 sendt til butikkerne · 3 en butik har sagt ja · 4 modtaget – send SMS
// 5 afventer kundeafhentning (SMS sendt) · 6 afhentet (afsluttet)
const TRIN = 6;

function forloeb(k, v) {
  const andre = andreButikker().length;
  const afhentningsSms = k.sms.find((s) => s.type === 'afhentning');
  const smsSendt = Boolean(afhentningsSms?.sendt);
  const ja = v.svar.find((s) => s.svar === 'ja');

  switch (v.status) {
    case 'aaben':
      return {
        gruppe: 'afventer', trin: 2, pille: 'afventer', tekst: 'Afventer svar',
        fod: `${v.svar.length} af ${andre} butikker har svaret · ${fristTekst(k.frist)}`,
      };
    case 'afventer_modtagelse':
      return {
        gruppe: 'paavej', trin: 3, pille: 'paavej', tekst: `På vej fra ${v.afsenderButik?.navn ?? 'butik'}`,
        fod: `Accepteret ${ja ? siden(ja.tidspunkt) : ''}`.trim(),
        handling: 'Markér som modtaget, når varen er kommet',
      };
    case 'modtaget':
      if (k.afhentet) {
        return { gruppe: 'afsluttet', trin: 6, pille: 'faerdig', tekst: 'Afhentet', slut: true,
          fod: `Afhentet ${siden(k.afhentet)}` };
      }
      if (smsSendt) {
        return { gruppe: 'afhentning', trin: 5, pille: 'afhentning', tekst: 'Afventer kundeafhentning',
          fod: `SMS sendt ${siden(afhentningsSms.sendt)}`,
          handling: 'Tryk “Afhentet”, når kunden henter varen' };
      }
      return {
        gruppe: 'klar', trin: 4, pille: 'klar', tekst: 'Modtaget',
        fod: k.klarTilSms ? 'Klar til afhentning' : 'Venter på de andre varer på sedlen',
        handling: k.klarTilSms ? 'Send SMS til kunden' : afhentningsSms ? 'SMS fejlede – prøv igen' : null,
      };
    case 'ikke_tilgaengelig':
      return { gruppe: 'afsluttet', trin: 3, pille: 'ikke', tekst: 'Ikke tilgængelig', graa: true,
        fod: 'Ingen butik havde varen' };
    case 'udloebet':
    default:
      return { gruppe: 'afsluttet', trin: 2, pille: 'udloebet', tekst: 'Udløbet', graa: true,
        fod: `Fristen udløb ${dato(k.frist)}` };
  }
}

function fremdrift(trin, { slut = false, graa = false } = {}) {
  const klasse = `fremdrift${slut ? ' fremdrift--slut' : ''}${graa ? ' fremdrift--graa' : ''}`;
  return el('div', { klasse, role: 'img', 'aria-label': `Trin ${trin} af ${TRIN}` },
    Array.from({ length: TRIN }, (_, i) => el('span', { klasse: i < trin ? 'fyldt' : '' })));
}

const pille = (klasse, tekst) => el('span', { klasse: `pille pille--${klasse}`, tekst });
const vareIkon = (kategori) => el('span', { klasse: 'vkort__ikon' }, ikon(kategori, 22));

// Alle varer fra jeres egne kundesedler, nyeste først
function alleUdgaaende() {
  return tilstand.kundesedler.flatMap((k) => k.varelinjer.map((v) => ({ k, v, f: forloeb(k, v) })));
}

function senesteAendring({ k, v }) {
  const tider = [k.oprettet, ...v.svar.map((s) => s.tidspunkt), ...k.sms.map((s) => s.sendt || s.oprettet)];
  return Math.max(...tider.filter(Boolean).map((t) => new Date(t).getTime()));
}

// Kort for én af jeres egne varer. Overskrift = varenavn.
function udgaaendeKort({ k, v, f }) {
  return el('a', { klasse: 'vkort', href: `#sag/${k.id}/${v.id}`, id: `vl-${v.id}` },
    el('div', { klasse: 'vkort__top' },
      vareIkon(v.kategori),
      el('div', {},
        el('h3', { klasse: 'vkort__navn', tekst: v.varenavn }),
        el('div', { klasse: 'vkort__detaljer', tekst: detaljer(v) })),
      el('span', { klasse: 'vkort__status' }, pille(f.pille, f.tekst))),
    fremdrift(f.trin, f),
    f.handling ? el('div', { klasse: 'vkort__handling' }, ikon('advarsel', 16), f.handling) : null,
    el('div', { klasse: 'vkort__bund' },
      ikon('person', 16),
      el('div', {},
        el('span', { klasse: 'vkort__kunde',
          tekst: [k.kundeNavn || 'Anonymiseret kunde', k.kundeTelefon].filter(Boolean).join(' · ') }),
        el('span', { klasse: 'vkort__fod', tekst: f.fod })),
      el('span', { klasse: 'pil' }, ikon('vinkel', 18))));
}

function tomTilstand(titel, tekst) {
  return el('div', { klasse: 'tom-tilstand' }, el('strong', { tekst: titel }), tekst);
}

// ---------- Start, session og log ud (US1) ----------

async function start() {
  try {
    tilstand.session = await api('/auth/mig'); // 401 sender automatisk til login.html
  } catch {
    return;
  }
  if (tilstand.session.rolle !== 'butik') {
    location.href = 'login.html'; // kun butikker (FR-003)
    return;
  }
  const { session } = tilstand;
  document.getElementById('butikNavn').textContent = session.butik.navn;
  document.getElementById('klokkeIkon').append(ikon('klokke', 18));
  document.getElementById('nyDato').textContent =
    `${session.butik.navn} · ${new Date().toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' })}`;
  document.getElementById('kvButik').textContent = session.butik.navn;
  indsaetIkoner();

  try {
    tilstand.butikker = await api('/butikker');
  } catch {
    tilstand.butikker = [];
  }
  document.getElementById('kvModtagere').textContent =
    `Sendes automatisk til ${andreButikker().length || 'de andre'} butikker med notifikation`;

  tilfoejVare();
  await hentData();
  window.addEventListener('hashchange', vis);
  vis();
  setInterval(async () => {
    await hentData();
    if (aktuelVisning() !== 'ny') vis({ stille: true });
  }, OPDATERING_MS);
}

document.getElementById('logUd').addEventListener('click', async () => {
  try {
    await api('/auth/logout', { metode: 'POST' });
  } finally {
    location.href = 'login.html';
  }
});

async function hentData() {
  const [kundesedler, forespoergsler] = await Promise.allSettled([
    api('/kundesedler'),
    api('/forespoergsler'),
    hentNotifikationer(),
  ]);
  if (kundesedler.status === 'fulfilled') tilstand.kundesedler = kundesedler.value;
  visFejlboks(document.getElementById('udgaaendeFejl'), kundesedler.status === 'rejected' ? kundesedler.reason.message : '');
  if (forespoergsler.status === 'fulfilled') tilstand.forespoergsler = forespoergsler.value;
  visFejlboks(document.getElementById('indgaaendeFejl'), forespoergsler.status === 'rejected' ? forespoergsler.reason.message : '');
  opdaterTaellere();
  tilbydSms();
}

// ---------- Navigation ----------

const aktuelVisning = () => location.hash.slice(1).split('/')[0] || 'oversigt';
let fremhaevId = null;

function vis({ stille = false } = {}) {
  const [visning, a, b] = location.hash.slice(1).split('/');
  const navn = ['oversigt', 'ny', 'udgaaende', 'indgaaende', 'sag'].includes(visning) ? visning : 'oversigt';

  if (!stille && svarDialog.open) svarDialog.close(); // et svar hører til den side, det blev åbnet fra
  document.querySelectorAll('[data-visning]').forEach((s) => { s.hidden = s.dataset.visning !== navn; });
  document.querySelectorAll('.nav a').forEach((link) => {
    const aktiv = link.dataset.side === (navn === 'sag' ? 'udgaaende' : navn);
    link.classList.toggle('aktiv', aktiv);
    if (aktiv) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  if (navn === 'oversigt') visOversigt();
  if (navn === 'ny' && !stille) visNy();
  if (navn === 'udgaaende') {
    if (a && FILTRE.some(([f]) => f === a)) tilstand.filter = a;
    visUdgaaende();
  }
  if (navn === 'indgaaende') visIndgaaende();
  if (navn === 'sag') visSag(Number(a), b ? Number(b) : null);

  if (!stille) window.scrollTo({ top: 0 });
  if (fremhaevId) {
    const maal = document.getElementById(fremhaevId);
    fremhaevId = null;
    if (maal) {
      maal.scrollIntoView({ behavior: 'smooth', block: 'center' });
      maal.classList.add('fremhaevet');
    }
  }
}

function opdaterTaellere() {
  const udg = alleUdgaaende();
  const aktive = udg.filter(({ f }) => f.gruppe !== 'afsluttet').length;
  const ubesvarede = tilstand.forespoergsler.flatMap((f) => f.varelinjer).filter((v) => !v.svar.length).length;

  const saet = (id, tekst) => {
    const e = document.getElementById(id);
    e.textContent = tekst;
    e.hidden = !tekst;
  };
  saet('navUdgaaende', aktive ? String(aktive) : '');
  saet('navIndgaaende', ubesvarede ? String(ubesvarede) : '');
  saet('hkUdgaaende', aktive ? `${aktive} i gang` : '');
  saet('hkIndgaaende', ubesvarede ? `${ubesvarede} venter på svar` : '');
}

// ---------- Oversigt ----------

function visOversigt() {
  const udg = alleUdgaaende();
  const antal = (gruppe) => udg.filter(({ f }) => f.gruppe === gruppe).length;
  const ubesvarede = tilstand.forespoergsler.flatMap((f) => f.varelinjer).filter((v) => !v.svar.length).length;

  const felt = (href, ikonNavn, tal, navn, fremhaev = false) =>
    el('a', { klasse: `statusfelt${fremhaev ? ' statusfelt--fremhaev' : ''}`, href },
      el('div', { klasse: 'statusfelt__top' },
        el('span', { klasse: 'statusfelt__ikon' }, ikon(ikonNavn, 18)),
        el('span', { klasse: 'statusfelt__tal', tekst: String(tal) })),
      el('span', { klasse: 'statusfelt__navn', tekst: navn }));

  document.getElementById('statusfelter').replaceChildren(
    felt('#indgaaende', 'bakke', ubesvarede, 'Indgående – venter på jer', ubesvarede > 0),
    felt('#udgaaende/afventer', 'ur', antal('afventer'), 'Afventer svar'),
    felt('#udgaaende/paavej', 'lastbil', antal('paavej'), 'På vej til jer'),
    felt('#udgaaende/klar', 'pose', antal('klar'), 'Modtaget – send SMS til kunden'),
    felt('#udgaaende/afhentning', 'person', antal('afhentning'), 'Afventer kundeafhentning'),
  );

  const seneste = udg
    .filter(({ f }) => f.gruppe !== 'afsluttet')
    .sort((x, y) => senesteAendring(y) - senesteAendring(x))
    .slice(0, 6);
  document.getElementById('senesteListe').replaceChildren(
    ...(seneste.length
      ? seneste.map(udgaaendeKort)
      : [tomTilstand('Ingen aktive forespørgsler', 'Opret en kundeseddel, når en kunde mangler en vare.')])
  );
}

// ---------- Udgående (jeres forespørgsler) ----------

const soegefelt = document.getElementById('udgaaendeSoeg');
soegefelt.setAttribute('aria-label', 'Søg i udgående');
soegefelt.addEventListener('input', () => {
  tilstand.soeg = soegefelt.value.trim().toLowerCase();
  visUdgaaende();
});

function visUdgaaende() {
  const udg = alleUdgaaende().sort((x, y) => senesteAendring(y) - senesteAendring(x));
  const iFilter = (filter, { f }) => (filter === 'aktive' ? f.gruppe !== 'afsluttet' : f.gruppe === filter);

  document.getElementById('udgaaendeFiltre').replaceChildren(
    ...FILTRE.map(([filter, tekst]) =>
      el('button', {
        type: 'button',
        klasse: `chip${tilstand.filter === filter ? ' aktiv' : ''}`,
        onclick: () => { location.hash = `#udgaaende/${filter}`; },
      }, tekst, el('span', { klasse: 'antal', tekst: String(udg.filter((u) => iFilter(filter, u)).length) })))
  );

  const soeg = tilstand.soeg;
  const vist = udg
    .filter((u) => iFilter(tilstand.filter, u))
    .filter(({ k, v }) => !soeg ||
      [v.varenavn, v.stylenr, k.kundeNavn, k.kundeTelefon].some((t) => t?.toLowerCase().includes(soeg)));

  document.getElementById('udgaaendeListe').replaceChildren(
    ...(vist.length
      ? vist.map(udgaaendeKort)
      : [soeg
          ? tomTilstand('Ingen varer matcher søgningen')
          : tomTilstand('Ingen varer her')])
  );
}

// ---------- Indgående (de andre butikkers forespørgsler) ----------

function indgaaendeKort(f, v) {
  const egetSvar = v.svar[0];
  const ny = Date.now() - new Date(f.oprettet) < 86400000;
  return el('article', { klasse: `vkort${egetSvar ? ' vkort--daempet' : ''}`, id: `fs-${f.kundeseddelId}-${v.id}`, 'data-seddel': f.kundeseddelId },
    el('div', { klasse: 'vkort__top' },
      vareIkon(v.kategori),
      el('div', {},
        el('h3', { klasse: 'vkort__navn', tekst: v.varenavn }),
        el('div', { klasse: 'vkort__detaljer', tekst: detaljer(v) })),
      el('span', { klasse: 'vkort__status' },
        egetSvar ? pille('ikke', 'I sagde nej') : ny ? pille('ny', 'Ny') : pille('afventer', 'Venter'))),
    v.bemaerkning ? el('div', { klasse: 'vkort__citat', tekst: `“${v.bemaerkning}”` }) : null,
    egetSvar?.kommentar ? el('div', { klasse: 'vkort__citat', tekst: `Jeres kommentar: ${egetSvar.kommentar}` }) : null,
    el('div', { klasse: 'vkort__bund' },
      ikon('lastbil', 16),
      el('div', {},
        el('span', { klasse: 'vkort__kunde', tekst: `Fra ${f.oprettendeButik.navn}` }),
        el('span', { klasse: 'vkort__fod', tekst: `${f.initialer} · ${siden(f.oprettet)} · ${fristTekst(f.frist)}` }))),
    egetSvar
      ? null
      : el('div', { klasse: 'vkort__knapper' },
          el('button', { type: 'button', klasse: 'knap knap--kant', tekst: 'Nej', onclick: () => aabnSvar(f, v, 'nej') }),
          el('button', { type: 'button', klasse: 'knap knap--sort', onclick: () => aabnSvar(f, v, 'ja') },
            ikon('flueben', 16), 'Ja, vi har den')));
}

function visIndgaaende() {
  // Kun åbne varer: en vare med ja forsvinder, og en forespørgsel uden åbne varer vises ikke (FR-014, FR-016)
  const alle = tilstand.forespoergsler.flatMap((f) => f.varelinjer.map((v) => ({ f, v })));
  const ubesvarede = alle.filter(({ v }) => !v.svar.length);
  const besvarede = alle.filter(({ v }) => v.svar.length);

  document.getElementById('indgaaendeListe').replaceChildren(
    ...(ubesvarede.length
      ? ubesvarede.map(({ f, v }) => indgaaendeKort(f, v))
      : [tomTilstand('Ingen forespørgsler venter på jer')])
  );
  document.getElementById('besvaretBlok').hidden = !besvarede.length;
  document.getElementById('besvaretListe').replaceChildren(...besvarede.map(({ f, v }) => indgaaendeKort(f, v)));
}

// Svar-dialog (US5)
const svarDialog = document.getElementById('svarDialog');
const svarForm = document.getElementById('svarForm');
const svarFejl = document.getElementById('svarFejl');
let svarVare = null;

function opdaterSvarInfo() {
  const valg = svarForm.svar.value;
  const fra = svarVare?.f.oprettendeButik.navn;
  const info = document.getElementById('svarInfo');
  info.replaceChildren(ikon(valg === 'ja' ? 'lastbil' : 'advarsel', 18), el('span', {
    tekst: valg === 'ja'
      ? `Når I svarer ja, forsvinder varen hos alle andre butikker, og ${fra} får besked. I sender varen til ${fra}.`
      : `${fra} kan stadig få varen fra en af de andre butikker.`,
  }));
}

function aabnSvar(f, v, valg) {
  svarVare = { f, v };
  document.getElementById('svarTitel').textContent = `Svar til ${f.oprettendeButik.navn}`;
  document.getElementById('svarVare').replaceChildren(
    vareIkon(v.kategori),
    el('div', {}, el('strong', { tekst: v.varenavn }), el('div', { klasse: 'diskret', tekst: detaljer(v) })));
  svarForm.reset();
  svarForm.querySelector(`input[value="${valg}"]`).checked = true;
  opdaterSvarInfo();
  visFejlboks(svarFejl, '');
  svarDialog.showModal();
}

svarForm.addEventListener('change', opdaterSvarInfo);
document.getElementById('svarAnnuller').addEventListener('click', () => svarDialog.close());
svarForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const svar = svarForm.svar.value;
  const kommentar = document.getElementById('svarKommentar').value.trim();
  const knap = document.getElementById('svarSend');
  knap.disabled = true;
  try {
    await api(`/varelinjer/${svarVare.v.id}/svar`, {
      metode: 'POST',
      data: kommentar ? { svar, kommentar } : { svar },
    });
    svarDialog.close();
  } catch (fejl) {
    // Fx 409: en anden butik nåede at svare ja først. Varen forsvinder ved genindlæsning.
    visFejlboks(svarFejl, fejl.message);
  } finally {
    knap.disabled = false;
  }
  await hentData();
  if (aktuelVisning() === 'indgaaende') visIndgaaende();
});

// ---------- Sag: følg én vare fra start til slut ----------

function tidslinjePunkt(klasse, ikonNavn, titel, tekst, citat) {
  return el('li', { klasse },
    el('span', { klasse: 'tl-prik' }, ikon(ikonNavn, 16)),
    el('div', {},
      el('div', { klasse: 'tl-titel', tekst: titel }),
      tekst ? el('div', { klasse: 'tl-tekst', tekst }) : null,
      citat ? el('div', { klasse: 'tl-citat', tekst: `“${citat}”` }) : null));
}

function tidslinje(k, v) {
  const andre = andreButikker().length;
  const egen = tilstand.session.butik.navn;
  const ja = v.svar.find((s) => s.svar === 'ja');
  const afgjortUden = v.status === 'ikke_tilgaengelig' || v.status === 'udloebet';
  const punkter = [];

  // 1: kundesedlen er oprettet
  punkter.push(tidslinjePunkt('faerdig', 'seddel', 'Kundeseddel oprettet',
    `${k.oprettendeButik.navn} · ${k.initialer} · ${tidspunkt(k.oprettet)}`));

  // 2: sendt til de andre butikker
  if (v.status === 'aaben') {
    punkter.push(tidslinjePunkt('aktuel', 'send', `Sendt til ${andre} butikker`,
      `${v.svar.length} af ${andre} har svaret – venter på et ja · frist ${tidspunkt(k.frist)}`));
  } else {
    punkter.push(tidslinjePunkt('faerdig', 'send', `Sendt til ${andre} butikker`, `${v.svar.length} af ${andre} svarede`));
  }

  // 3: en butik siger ja (eller ingen gør)
  if (v.afsenderButik) {
    punkter.push(tidslinjePunkt('faerdig', 'flueben', `Accepteret af ${v.afsenderButik.navn}`,
      ja ? tidspunkt(ja.tidspunkt) : '', ja?.kommentar));
  } else if (v.status === 'ikke_tilgaengelig') {
    punkter.push(tidslinjePunkt('stop', 'kryds', 'Ingen butik havde varen', `Alle ${andre} butikker svarede nej`));
  } else if (v.status === 'udloebet') {
    punkter.push(tidslinjePunkt('stop', 'ur', 'Fristen udløb', `Ingen butik svarede ja inden ${tidspunkt(k.frist)}`));
  } else {
    punkter.push(tidslinjePunkt('kommende', 'flueben', 'En butik siger ja', 'Varen sendes fra den første butik, der svarer ja'));
  }

  // 4: på vej / modtaget i butikken
  if (!afgjortUden) {
    if (v.status === 'afventer_modtagelse') {
      punkter.push(tidslinjePunkt('aktuel', 'lastbil', `På vej til ${egen}`, 'Tryk “Markér som modtaget”, når varen er kommet'));
    } else if (v.status === 'modtaget') {
      punkter.push(tidslinjePunkt('faerdig', 'pose', `Modtaget i ${egen}`, null));
    } else {
      punkter.push(tidslinjePunkt('kommende', 'lastbil', `Sendes til ${egen}`, null));
    }
  }

  // 5: kunden får besked
  const relevantSms = k.sms.filter((s) =>
    afgjortUden ? s.type === 'ikke_tilgaengelig' || s.type === 'afslag' : s.type === 'afhentning');
  const sendt = relevantSms.find((s) => s.sendt);
  const fejlet = relevantSms.find((s) => !s.sendt);
  const titel = afgjortUden ? 'Kunden får besked' : 'Kunden har fået SMS';
  if (sendt) {
    punkter.push(tidslinjePunkt('faerdig', 'besked', afgjortUden ? 'Kunden har fået besked' : titel, `SMS sendt ${tidspunkt(sendt.sendt)}`));
  } else if (fejlet) {
    punkter.push(tidslinjePunkt('aktuel', 'advarsel', titel, 'SMS’en blev ikke sendt – prøv igen nedenfor'));
  } else if (v.status === 'modtaget' && k.klarTilSms) {
    punkter.push(tidslinjePunkt('aktuel', 'besked', 'Send SMS til kunden', 'Alle varer på sedlen er afgjort'));
  } else if (v.status === 'modtaget' || afgjortUden) {
    punkter.push(tidslinjePunkt('kommende', 'besked', titel, 'Sendes, når alle varer på sedlen er afgjort'));
  } else {
    punkter.push(tidslinjePunkt('kommende', 'besked', 'Kunden får SMS', 'Når varen er modtaget'));
  }

  // 6: kunden henter varen
  if (!afgjortUden) {
    if (k.afhentet) {
      punkter.push(tidslinjePunkt('faerdig', 'person', 'Afhentet af kunden', tidspunkt(k.afhentet)));
    } else if (v.status === 'modtaget' && sendt) {
      punkter.push(tidslinjePunkt('aktuel', 'person', 'Afventer kundeafhentning', 'Tryk “Afhentet”, når kunden henter varen'));
    } else {
      punkter.push(tidslinjePunkt('kommende', 'person', 'Kunden henter varen', 'Når kunden har fået SMS'));
    }
  }

  return el('ol', { klasse: 'tidslinje' }, punkter);
}

function svarFraButikker(v) {
  const andre = andreButikker();
  const besvaret = v.svar.length;
  const raekker = andre.map((b) => {
    const s = v.svar.find((x) => x.butik?.id === b.id);
    let klasse = '';
    let ikonNavn = 'ur';
    let tekst;
    if (s?.svar === 'ja') {
      klasse = 'svar-ja'; ikonNavn = 'flueben';
      tekst = `Ja${s.kommentar ? ` – ${s.kommentar}` : ''} · ${tidspunkt(s.tidspunkt)}`;
    } else if (s?.svar === 'nej') {
      klasse = 'svar-nej'; ikonNavn = 'kryds';
      tekst = `Nej · ${tidspunkt(s.tidspunkt)}`;
    } else if (v.afsenderButik) {
      tekst = `Lukket – løst af ${v.afsenderButik.navn}`;
    } else if (v.status === 'aaben') {
      tekst = 'Venter på svar';
    } else {
      tekst = 'Svarede ikke';
    }
    return el('li', { klasse }, el('span', { klasse: 'svar-ikon' }, ikon(ikonNavn, 14)),
      el('span', { klasse: 'butiknavn', tekst: b.navn }), el('span', { klasse: 'svartekst', tekst }));
  });
  return el('div', { klasse: 'kort' },
    el('h2', { klasse: 'kort__titel' }, 'Svar fra butikkerne',
      el('span', { klasse: 'hoejre', tekst: `${besvaret} af ${andre.length} har svaret` })),
    el('ul', { klasse: 'svarliste' }, raekker));
}

function kundeseddelInfo(k, v) {
  const raekke = (navn, vaerdi) => (vaerdi ? el('tr', {}, el('th', { tekst: navn }), el('td', { tekst: vaerdi })) : null);
  return el('div', { klasse: 'kort' },
    el('h2', { klasse: 'kort__titel' }, ikon('person', 18), 'Kundeseddel',
      el('span', { klasse: 'hoejre', tekst: `#${k.id}` })),
    el('table', { klasse: 'info-tabel' }, el('tbody', {},
      raekke('Kunde', k.kundeNavn || 'Anonymiseret'),
      raekke('Telefon', k.kundeTelefon),
      raekke('Oprettet af', `${k.initialer} · ${k.oprettendeButik.navn}`),
      raekke('Oprettet', tidspunkt(k.oprettet)),
      raekke('Frist', tidspunkt(k.frist)),
      raekke('Afhentet', k.afhentet ? tidspunkt(k.afhentet) : null),
      raekke('Afsluttet', k.afsluttet ? tidspunkt(k.afsluttet) : null))),
    k.varelinjer.length > 1
      ? el('div', { style: 'margin-top:18px' },
          el('div', { klasse: 'etiket', tekst: `Alle ${k.varelinjer.length} varer på sedlen` }),
          el('ul', { klasse: 'soeskende' }, k.varelinjer.map((s) => {
            const f = forloeb(k, s);
            return el('li', {}, el('a', { href: `#sag/${k.id}/${s.id}`, klasse: s.id === v.id ? 'denne' : '' },
              ikon(s.kategori, 16), el('span', { tekst: s.varenavn }), pille(f.pille, f.tekst)));
          })))
      : null);
}

function smsKort(k) {
  if (!k.sms.length) return null;
  return el('div', { klasse: 'kort' },
    el('h2', { klasse: 'kort__titel' }, ikon('besked', 18), 'SMS til kunden'),
    el('ul', { klasse: 'sms-liste' }, k.sms.map((s) =>
      el('li', {},
        el('strong', { tekst: SMS_TYPE_TEKST[s.type] || s.type }),
        s.sendt
          ? el('span', { klasse: 'diskret', tekst: ` · sendt ${tidspunkt(s.sendt)}` })
          : el('span', { klasse: 'sms-fejl', tekst: ` · ikke sendt (${s.fejl || 'ukendt fejl'}) ` }),
        !s.sendt ? el('button', { type: 'button', klasse: 'knap knap--kant knap--lille', tekst: 'Prøv igen', onclick: () => gensendSms(s.id) }) : null,
        el('div', { klasse: 'sms-boble', tekst: s.tekst })))));
}

async function visSag(kundeseddelId, vareId) {
  const indhold = document.getElementById('sagIndhold');
  let k = tilstand.kundesedler.find((x) => x.id === kundeseddelId);
  if (!k) {
    try {
      k = await api(`/kundesedler/${kundeseddelId}`);
    } catch {
      indhold.replaceChildren(tomTilstand('Kundesedlen findes ikke', 'Den er måske slettet eller tilhører en anden butik.'));
      return;
    }
  }
  const v = k.varelinjer.find((x) => x.id === vareId) || k.varelinjer[0];
  const f = forloeb(k, v);

  const handling = v.status === 'afventer_modtagelse'
    ? el('div', { klasse: 'handlingsbar' },
        el('p', {}, el('strong', { tekst: `Er ${v.varenavn} kommet fra ${v.afsenderButik?.navn}?` })),
        el('button', { type: 'button', klasse: 'knap knap--roed', onclick: () => markerModtaget(v.id) },
          ikon('flueben', 18), 'Markér som modtaget'))
    : k.klarTilSms
      ? el('div', { klasse: 'handlingsbar' },
          el('p', {}, el('strong', { tekst: 'Alle varer på sedlen er afgjort.' }), ' Giv kunden besked.'),
          el('button', { type: 'button', klasse: 'knap knap--roed', onclick: () => aabnSmsDialog(k) },
            ikon('besked', 18), 'Send SMS til kunden'))
      : f.gruppe === 'afhentning'
        ? el('div', { klasse: 'handlingsbar' },
            el('p', {}, el('strong', { tekst: `Er ${k.kundeNavn || 'kunden'} kommet for at hente varerne?` }),
              k.kundeTelefon ? ` Tlf. ${k.kundeTelefon}` : ''),
            el('button', { type: 'button', klasse: 'knap knap--roed', onclick: () => markerAfhentet(k) },
              ikon('flueben', 18), 'Afhentet'))
        : null;

  indhold.replaceChildren(
    el('div', { klasse: 'sag-hoved' },
      vareIkon(v.kategori),
      el('div', { style: 'flex:1;min-width:0' },
        el('h1', { klasse: 'display', tekst: v.varenavn }),
        el('div', { klasse: 'sag-hoved__meta' },
          el('span', { tekst: detaljer(v) }),
          pille(f.pille, f.tekst),
          el('span', { klasse: 'sag-hoved__nr', tekst: `Kundeseddel #${k.id}` })),
        v.bemaerkning ? el('div', { klasse: 'tl-citat', style: 'margin-top:12px', tekst: v.bemaerkning }) : null)),
    el('div', { klasse: 'sag-layout' },
      el('div', {},
        el('div', { klasse: 'kort' },
          el('h2', { klasse: 'kort__titel' }, 'Hvor er varen?'),
          tidslinje(k, v)),
        svarFraButikker(v)),
      el('div', {}, kundeseddelInfo(k, v), smsKort(k))),
    ...(handling ? [handling] : []));
}

async function markerModtaget(varelinjeId) {
  try {
    await api(`/varelinjer/${varelinjeId}/modtaget`, { metode: 'POST' });
  } catch (fejl) {
    alert(fejl.message);
  }
  await hentData();
  vis({ stille: true });
}

// Kunden har hentet varerne: hele kundesedlen går til Afsluttet
async function markerAfhentet(k) {
  const modtagne = k.varelinjer.filter((v) => v.status === 'modtaget');
  const tekst = modtagne.length > 1
    ? `Markér alle ${modtagne.length} varer på kundeseddel #${k.id} som afhentet?`
    : `Markér ${modtagne[0]?.varenavn ?? 'varen'} som afhentet?`;
  if (!confirm(tekst)) return;
  try {
    await api(`/kundesedler/${k.id}/afhentet`, { metode: 'POST' });
  } catch (fejl) {
    alert(fejl.message);
  }
  await hentData();
  vis({ stille: true });
}

async function gensendSms(smsId) {
  try {
    await api(`/sms/${smsId}/gensend`, { metode: 'POST' });
  } catch (fejl) {
    alert(`SMS’en blev ikke sendt: ${fejl.message}`);
  }
  await hentData();
  vis({ stille: true });
}

// ---------- SMS-dialog (US9, FR-021) ----------

const smsDialog = document.getElementById('smsDialog');
const smsValg = document.getElementById('smsValg');
const smsRedigering = document.getElementById('smsRedigering');
const smsTekst = document.getElementById('smsTekst');
const smsFejl = document.getElementById('smsFejl');
const tilbudtSms = new Set(); // kundesedler, hvor SMS-dialogen allerede er vist
let smsKundeseddel = null;

// Dialogen åbnes automatisk én gang, når en kundeseddel bliver klar (ikke midt i en ny kundeseddel)
function tilbydSms() {
  if (smsDialog.open || svarDialog.open || aktuelVisning() === 'ny') return;
  const klar = tilstand.kundesedler.find((k) => k.klarTilSms && !tilbudtSms.has(k.id));
  if (klar) aabnSmsDialog(klar);
}

function aabnSmsDialog(k) {
  smsKundeseddel = k;
  tilbudtSms.add(k.id);
  const modtagne = k.varelinjer.filter((v) => v.status === 'modtaget');
  document.getElementById('smsTitel').textContent =
    modtagne.length === 1 ? `${modtagne[0].varenavn} er modtaget` : `${modtagne.length} varer er modtaget`;
  document.getElementById('smsIntro').textContent =
    `Vil du sende en SMS til ${k.kundeNavn}, om at ${modtagne.length === 1 ? 'varen er' : 'varerne er'} klar til afhentning?`;
  document.getElementById('smsTil').textContent = `Til: ${k.kundeNavn}`;
  document.getElementById('smsTlf').textContent = k.kundeTelefon || '';
  smsValg.hidden = false;
  smsRedigering.hidden = true;
  visFejlboks(smsFejl, '');
  smsDialog.showModal();
}

async function sendSms(data) {
  visFejlboks(smsFejl, '');
  try {
    await api(`/kundesedler/${smsKundeseddel.id}/sms`, { metode: 'POST', data });
    smsDialog.close();
  } catch (fejl) {
    // Ved fejl gemmes SMS'en og kan sendes igen fra sagen med "Prøv igen"
    visFejlboks(smsFejl, `SMS’en blev ikke sendt: ${fejl.message}`);
    if (fejl.status === 502 || fejl.status === 409) smsValg.hidden = smsRedigering.hidden = true;
  }
  await hentData();
  vis({ stille: true });
}

const opdaterTegn = () => {
  document.getElementById('smsTegn').textContent = `${smsTekst.value.length} / 640 tegn`;
};
smsTekst.addEventListener('input', opdaterTegn);
document.getElementById('smsJa').addEventListener('click', () => sendSms({}));
document.getElementById('smsNej').addEventListener('click', async () => {
  try {
    const udkast = await api(`/kundesedler/${smsKundeseddel.id}/sms-udkast`);
    smsTekst.value = udkast.tekst;
    opdaterTegn();
    smsValg.hidden = true;
    smsRedigering.hidden = false;
    smsTekst.focus();
  } catch (fejl) {
    visFejlboks(smsFejl, fejl.message);
  }
});
document.getElementById('smsSend').addEventListener('click', () => {
  if (!smsTekst.value.trim()) return visFejlboks(smsFejl, 'Skriv en tekst til kunden');
  sendSms({ tekst: smsTekst.value.trim() });
});
document.getElementById('smsLuk').addEventListener('click', () => smsDialog.close());

// ---------- Ny kundeseddel (US2, US3, US4): kunden én gang, varerne for sig ----------

const kundeseddelForm = document.getElementById('kundeseddelForm');
const kundeseddelFejl = document.getElementById('kundeseddelFejl');
const vareContainer = document.getElementById('varer');
const vareSkabelon = document.getElementById('vareSkabelon');
const gemKnap = document.getElementById('gemKundeseddel');
const nyFormular = document.getElementById('nyFormular');
const nySendt = document.getElementById('nySendt');
let vareUid = 0;

function visNy() {
  if (!nySendt.hidden) nulstilNy();
}

function nulstilNy() {
  const initialerVaerdi = kundeseddelForm.initialer.value; // medarbejderen er den samme
  kundeseddelForm.reset();
  kundeseddelForm.initialer.value = initialerVaerdi;
  nulstilFormularFejl();
  vareContainer.replaceChildren();
  tilfoejVare();
  nySendt.hidden = true;
  nyFormular.hidden = false;
}

// Giver hver vare sit nummer og sine feltnavne (varelinjer[i].felt), så fejl fra backend kan markeres
function nummererVarer() {
  const blokke = [...vareContainer.querySelectorAll('.vareblok')];
  blokke.forEach((blok, i) => {
    blok.querySelector('.vareNr').textContent = i + 1;
    blok.querySelectorAll('.felt[data-navn]').forEach((f) => {
      f.dataset.felt = `varelinjer[${i}].${f.dataset.navn}`;
    });
    blok.querySelector('.fjern').hidden = blokke.length === 1;
  });
  gemKnap.disabled = blokke.length === 0; // US4: der kan ikke gemmes uden varer
  opdaterKvittering();
}

function tilfoejVare() {
  const blok = vareSkabelon.content.firstElementChild.cloneNode(true);
  const uid = ++vareUid;
  indsaetIkoner(blok);
  blok.querySelectorAll('input[data-noegle="kategori"]').forEach((r) => { r.name = `kat-${uid}`; });
  // US3: kategorien vælges først, og felterne skifter med den (felterne nulstilles ved skift)
  blok.querySelector('.fliser').addEventListener('change', (e) => {
    visFelter(e.target.value, blok.querySelector('.vareblok__kategorifelter'), uid);
    nummererVarer();
  });
  blok.querySelector('.fjern').addEventListener('click', () => {
    blok.remove();
    nummererVarer();
  });
  forbindVarekatalog(blok);
  vareContainer.append(blok);
  nummererVarer();
  return blok;
}

// Varekatalog (FR-011b): ét stylenr har ét varenavn. Skrives navnet, foreslås varer fra kataloget, og et valg
// udfylder stylenummeret. Kendes stylenummeret, udfyldes navnet. Ændrer man et udfyldt navn (fx fordi man valgte
// den forkerte vare), ryddes stylenummeret, så et stylenr aldrig sendes med et forkert navn.
// Navne fra Løberens varesortiment kan ikke rettes. Andre navne må alle butikker rette via "Ret navn".
function forbindVarekatalog(blok) {
  const nummer = blok.querySelector('[data-noegle="stylenr"]');
  const navn = blok.querySelector('[data-noegle="varenavn"]');
  const status = blok.querySelector('[data-varestatus]');
  const ret = blok.querySelector('[data-ret-navn]');
  const gem = blok.querySelector('[data-gem-navn]');
  const fortryd = blok.querySelector('[data-fortryd-navn]');
  const forslag = blok.querySelector('[data-vareforslag]');
  let gemtNavn = null; // navnet fra kataloget, hvis nummeret er kendt
  let senest = '';
  let ventetid;
  let soegeVentetid;
  let soegning = 0; // kun svaret på den nyeste søgning vises
  let valgt = -1; // markeret forslag ved brug af piletaster
  let retter = false; // "Ret navn" er i gang: navnet ændres i kataloget, stylenummeret bliver

  const visKnapper = (tilstand) => {
    retter = tilstand === 'retter';
    ret.hidden = tilstand !== 'kendt';
    gem.hidden = fortryd.hidden = !retter;
  };
  const glem = () => { // navnet hører ikke længere til et kendt stylenr
    gemtNavn = null;
    navn.classList.remove('kendt');
    visKnapper();
  };
  const udfyld = (vare) => {
    gemtNavn = vare.varenavn;
    navn.value = vare.varenavn;
    navn.classList.add('kendt');
    skjulForslag();
    if (vare.fraSortiment) {
      visKnapper('laast');
      status.textContent = 'Fra Løberens varesortiment: navnet er låst.';
    } else {
      visKnapper('kendt');
      const rettet = vare.rettetAf ? ` · rettet af ${vare.rettetAf.navn}` : '';
      status.textContent = `Kendt stylenr: navnet er gemt${rettet}.`;
    }
    navn.dispatchEvent(new Event('input', { bubbles: true })); // opdatér kvitteringen
  };

  async function slaaOp() {
    const vaerdi = nummer.value.trim();
    if (vaerdi === senest) return;
    senest = vaerdi;
    if (!vaerdi) {
      if (gemtNavn !== null) navn.value = '';
      glem(); status.textContent = '';
      return;
    }
    try {
      const vare = await api(`/varer/${encodeURIComponent(vaerdi)}`);
      if (nummer.value.trim() === vaerdi) udfyld(vare);
    } catch (fejl) {
      if (nummer.value.trim() !== vaerdi) return;
      if (gemtNavn !== null) navn.value = ''; // navnet hørte til et andet nummer
      glem();
      status.textContent = fejl instanceof ApiFejl && fejl.status === 404
        ? 'Nyt stylenr: navnet huskes, når kundesedlen sendes.'
        : '';
    }
  }

  nummer.addEventListener('input', () => { clearTimeout(ventetid); ventetid = setTimeout(slaaOp, 350); });
  nummer.addEventListener('change', slaaOp);

  // ---- Forslag, mens varenavnet skrives ----
  function skjulForslag() {
    clearTimeout(soegeVentetid);
    soegning++;
    forslag.hidden = true;
    forslag.replaceChildren();
    navn.setAttribute('aria-expanded', 'false');
    valgt = -1;
  }

  function vaelg(vare) {
    nummer.value = vare.stylenr;
    senest = vare.stylenr; // undgå et nyt opslag på det samme nummer
    udfyld(vare);
    nummer.dispatchEvent(new Event('input', { bubbles: true })); // opdatér kvitteringen
  }

  function markerForslag(indeks) {
    const punkter = [...forslag.children];
    if (!punkter.length) return;
    valgt = (indeks + punkter.length) % punkter.length;
    punkter.forEach((li, i) => li.setAttribute('aria-selected', String(i === valgt)));
    punkter[valgt].scrollIntoView({ block: 'nearest' });
  }

  async function soeg() {
    const tekst = navn.value.trim();
    if (retter || gemtNavn !== null || tekst.length < 2) return skjulForslag();
    const denne = ++soegning;
    let varer = [];
    try {
      varer = await api(`/varer?soeg=${encodeURIComponent(tekst)}`);
    } catch {
      varer = [];
    }
    if (denne !== soegning || retter || gemtNavn !== null) return;
    valgt = -1;
    forslag.replaceChildren(...varer.map((vare) =>
      el('li', {
        role: 'option',
        'aria-selected': 'false',
        // mousedown i stedet for click, så valget sker før feltet mister fokus
        onmousedown: (e) => { e.preventDefault(); vaelg(vare); },
      },
      el('span', { tekst: vare.varenavn }),
      el('small', { tekst: vare.stylenr }))));
    forslag.hidden = varer.length === 0;
    navn.setAttribute('aria-expanded', String(varer.length > 0));
  }

  navn.addEventListener('input', () => {
    if (retter) return;
    if (gemtNavn !== null) {
      if (navn.value === gemtNavn) return;
      // Navnet passer ikke længere til stylenummeret: ryd det, og søg på det nye navn
      glem();
      nummer.value = '';
      senest = '';
      clearTimeout(ventetid);
      status.textContent = 'Stylenr er ryddet. Vælg den rigtige vare på listen, eller skriv stylenr.';
      nummer.dispatchEvent(new Event('input', { bubbles: true })); // opdatér kvitteringen
    }
    clearTimeout(soegeVentetid);
    soegeVentetid = setTimeout(soeg, 250);
  });
  navn.addEventListener('keydown', (e) => {
    if (forslag.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); markerForslag(valgt + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); markerForslag(valgt - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); skjulForslag(); }
    else if (e.key === 'Enter' && valgt >= 0) {
      e.preventDefault(); // send ikke kundesedlen
      forslag.children[valgt].dispatchEvent(new MouseEvent('mousedown', { cancelable: true }));
    }
  });
  navn.addEventListener('blur', skjulForslag);

  // ---- Ret et navn (kun stylenr, der ikke kommer fra varesortimentet) ----
  ret.addEventListener('click', () => {
    visKnapper('retter');
    status.textContent = 'Ret navnet. Det ændres alle steder, stylenummeret bruges.';
    navn.focus();
    navn.select();
  });
  fortryd.addEventListener('click', () => udfyld({ varenavn: gemtNavn }));
  gem.addEventListener('click', async () => {
    try {
      const vare = await api(`/varer/${encodeURIComponent(nummer.value.trim())}`, { metode: 'PATCH', data: { varenavn: navn.value } });
      // Andre varer på sedlen med samme nummer får også det rettede navn
      vareContainer.querySelectorAll('.vareblok').forEach((b) => {
        if (b !== blok && b.querySelector('[data-noegle="stylenr"]').value.trim() === vare.stylenr) {
          b.querySelector('[data-noegle="varenavn"]').value = vare.varenavn;
        }
      });
      udfyld(vare);
      status.textContent = 'Navnet er rettet alle steder.';
    } catch (fejl) {
      status.textContent = fejl.message;
    }
  });
}

document.getElementById('tilfoejVare').addEventListener('click', () => {
  const blok = tilfoejVare();
  blok.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

// Læser én vare. Tomme valgfrie felter og ikke-valgte radioknapper sendes ikke.
function laesVare(blok) {
  const vare = {};
  blok.querySelectorAll('[data-noegle]').forEach((felt) => {
    if (felt.type === 'radio' && !felt.checked) return;
    const vaerdi = felt.value.trim();
    if (vaerdi === '') return;
    vare[felt.dataset.noegle] = felt.dataset.noegle === 'antal' ? Number(vaerdi) : vaerdi;
  });
  return vare;
}

function laesKundeseddel() {
  return {
    initialer: kundeseddelForm.initialer.value.trim(),
    kundeNavn: kundeseddelForm.kundeNavn.value.trim(),
    kundeTelefon: kundeseddelForm.kundeTelefon.value.replace(/\s/g, ''),
    varelinjer: [...vareContainer.querySelectorAll('.vareblok')].map(laesVare),
  };
}

// Kvitteringen til højre viser hele kundesedlen, mens den udfyldes
function opdaterKvittering() {
  const data = laesKundeseddel();
  const kunde = fornavn(data.kundeNavn);
  document.getElementById('kvKunde').textContent = data.kundeNavn || 'Ny kunde';
  document.getElementById('kvTelefon').textContent = kundeseddelForm.kundeTelefon.value.trim() || '–';
  document.getElementById('kvInitialer').textContent = data.initialer || '–';
  document.getElementById('vareTitel').textContent = kunde ? `Varer til ${kunde}` : 'Varer';
  document.getElementById('vareAntal').textContent =
    data.varelinjer.length === 1 ? '1 vare' : `${data.varelinjer.length} varer`;
  document.getElementById('tilfoejVare').textContent = `+ Tilføj endnu en vare${kunde ? ` til ${kunde}` : ''}`;
  document.getElementById('kvVarer').replaceChildren(...data.varelinjer.map((v, i) =>
    el('li', {},
      el('span', { klasse: 'nr', tekst: String(i + 1) }),
      el('div', {},
        v.varenavn ? el('span', { tekst: v.varenavn }) : el('span', { klasse: 'tom', tekst: 'Varenavn mangler' }),
        el('small', {
          tekst: [KATEGORI_TEKST[v.kategori], v.stylenr && `Stylenr. ${v.stylenr}`, v.stoerrelse,
            KOEN_TEKST[v.koen], v.farve, v.note, v.antal > 1 && `${v.antal} stk.`].filter(Boolean).join(' · ') || 'Vælg kategori',
        })))));
  gemKnap.textContent = data.varelinjer.length > 1 ? `Send ${data.varelinjer.length} forespørgsler` : 'Send forespørgsel';
}

// Inputregler (de samme regler tjekkes også i backend):
// navn uden tal · telefon kun tal (og + foran til landekode) · stylenr store bogstaver, tal, - og / · initialer kun bogstaver, store
const INPUTREGLER = [
  ['#kundeNavn', (v) => v.replace(/\d/g, '')],
  ['#kundeTelefon', (v) => v.replace(/[^\d+ ]/g, '').replace(/(?!^)\+/g, '')],
  ['[data-noegle="stylenr"]', (v) => v.toUpperCase().replace(/[^A-Z0-9/-]/g, '')],
  ['#initialer', (v) => v.replace(/[^\p{L}]/gu, '').toUpperCase()],
];
kundeseddelForm.addEventListener('input', (e) => {
  for (const [vaelger, regel] of INPUTREGLER) {
    if (!e.target.matches(vaelger)) continue;
    const renset = regel(e.target.value);
    if (renset !== e.target.value) e.target.value = renset;
  }
}, true); // capture: renses før kvitteringen opdateres
kundeseddelForm.addEventListener('input', opdaterKvittering);
kundeseddelForm.addEventListener('change', opdaterKvittering);

function nulstilFormularFejl() {
  kundeseddelFejl.hidden = true;
  kundeseddelFejl.replaceChildren();
  kundeseddelForm.querySelectorAll('.felt').forEach((felt) => {
    felt.classList.remove('fejl');
    felt.querySelector(':scope > .feltfejl')?.remove();
  });
}

// Viser hovedbeskeden og markerer hvert felt, backend siger mangler
function visFormularFejl(besked, felter = []) {
  kundeseddelFejl.replaceChildren(document.createTextNode(besked));
  const umarkerede = [];
  for (const { felt, besked: feltBesked } of felter) {
    const element = kundeseddelForm.querySelector(`[data-felt="${CSS.escape(felt)}"]`);
    if (!element) {
      umarkerede.push(feltBesked);
      continue;
    }
    if (element.classList.contains('fejl')) continue; // én besked pr. felt
    element.classList.add('fejl');
    element.append(el('div', { klasse: 'feltfejl', tekst: feltBesked }));
  }
  if (umarkerede.length) kundeseddelFejl.append(el('ul', {}, umarkerede.map((b) => el('li', { tekst: b }))));
  kundeseddelFejl.hidden = false;
  kundeseddelFejl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

kundeseddelForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  nulstilFormularFejl();
  gemKnap.disabled = true;
  try {
    const k = await api('/kundesedler', { metode: 'POST', data: laesKundeseddel() });
    await hentData();
    visSendt(tilstand.kundesedler.find((x) => x.id === k.id) || { ...k, sms: k.sms || [] });
  } catch (fejl) {
    visFormularFejl(fejl.message, fejl instanceof ApiFejl ? fejl.felter : []);
  } finally {
    gemKnap.disabled = false;
  }
});

// Kvittering efter afsendelse: herfra kan hver vare følges
function visSendt(k) {
  const antal = k.varelinjer.length;
  nySendt.replaceChildren(
    el('div', { klasse: 'sendt__ikon' }, ikon('flueben', 34)),
    el('h2', { klasse: 'display side-titel', tekst: 'Forespørgslen er sendt' }),
    el('p', {
      klasse: 'side-intro',
      style: 'margin:12px auto 0',
      tekst: `${antal === 1 ? '1 vare' : `${antal} varer`} til ${k.kundeNavn} er sendt til ${andreButikker().length} butikker. ` +
        'Følg hver vare fra start til slut herunder eller under Udgående.',
    }),
    el('div', { klasse: 'kortliste' }, k.varelinjer.map((v) => udgaaendeKort({ k, v, f: forloeb(k, v) }))),
    el('div', { style: 'display:flex;gap:12px;justify-content:center;flex-wrap:wrap' },
      el('button', { type: 'button', klasse: 'knap knap--roed', onclick: nulstilNy }, ikon('plus', 18), 'Opret ny kundeseddel'),
      el('a', { klasse: 'knap knap--kant', href: '#udgaaende' }, 'Se alle udgående')));
  nyFormular.hidden = true;
  nySendt.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---------- Notifikationer (US7) ----------

const notifikationKnap = document.getElementById('notifikationKnap');
const notifikationBadge = document.getElementById('notifikationBadge');
const notifikationListe = document.getElementById('notifikationListe');

async function hentNotifikationer() {
  try {
    const ulaeste = await api('/notifikationer?ulaest=true');
    notifikationBadge.textContent = ulaeste.length;
    notifikationBadge.hidden = ulaeste.length === 0;
    if (!notifikationListe.hidden) await visNotifikationsliste();
  } catch {
    // badge opdateres ved næste polling
  }
}

async function visNotifikationsliste() {
  const alle = (await api('/notifikationer')).slice(0, 30);
  notifikationListe.replaceChildren(
    el('h3', { tekst: 'Notifikationer' }),
    ...(alle.length
      ? alle.map((n) =>
          el('button', { type: 'button', klasse: n.laest ? '' : 'ulaest', onclick: () => aabnNotifikation(n) },
            n.tekst, el('span', { klasse: 'tid', tekst: siden(n.oprettet) })))
      : [el('div', { klasse: 'tom', tekst: 'Ingen notifikationer.' })])
  );
}

async function aabnNotifikation(n) {
  if (!n.laest) await api(`/notifikationer/${n.id}/laest`, { metode: 'POST' });
  lukNotifikationer();
  await hentData();
  if (n.type === 'ny_forespoergsel') {
    const kort = tilstand.forespoergsler.find((f) => f.kundeseddelId === n.kundeseddelId);
    fremhaevId = kort ? `fs-${kort.kundeseddelId}-${kort.varelinjer[0].id}` : null;
    if (location.hash === '#indgaaende') vis(); else location.hash = '#indgaaende';
  } else {
    location.hash = `#sag/${n.kundeseddelId}`;
  }
}

function lukNotifikationer() {
  notifikationListe.hidden = true;
  notifikationKnap.setAttribute('aria-expanded', 'false');
}

notifikationKnap.addEventListener('click', async (e) => {
  e.stopPropagation();
  notifikationListe.hidden = !notifikationListe.hidden;
  notifikationKnap.setAttribute('aria-expanded', String(!notifikationListe.hidden));
  if (!notifikationListe.hidden) await visNotifikationsliste();
});
document.addEventListener('click', (e) => {
  if (!notifikationListe.hidden && !notifikationListe.contains(e.target)) lukNotifikationer();
});

start();
