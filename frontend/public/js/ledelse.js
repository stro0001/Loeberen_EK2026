// PRÆSENTATIONSLAG: ledelsens nøgletal
// T092 (US12) adgang og log ud · T098 (US13) nøgletal og periode · T101 (US14) valg af butik
import { api, ApiFejl } from './api.js';
import { soejlediagram, cirkeldiagram, lodretSoejlediagram } from './grafer.js';

// Cirkeldiagrammet viser kun de afsluttede forløb. Farverne er tjekket for farveblindhed.
const AFSLUTTET = [
  { status: 'modtaget', tekst: 'Modtaget', farve: '#b61a1e' },
  { status: 'udloebet', tekst: 'Udløbet', farve: '#8a847c' },
  { status: 'ikke_tilgaengelig', tekst: 'Ikke tilgængelig', farve: '#111111' },
];
const KATEGORI_TEKST = { loebesko: 'Løbesko', loebetoej: 'Løbetøj', tilbehoer: 'Tilbehør' };

const form = document.getElementById('filterForm');
const fejlboks = document.getElementById('noegletalFejl');
const tal = (n) => n.toLocaleString('da-DK');

function raekke(celler, valgt = false) {
  const tr = document.createElement('tr');
  if (valgt) tr.className = 'valgt';
  for (const celle of celler) {
    const td = document.createElement('td');
    if (celle instanceof Node) td.append(celle);
    else td.textContent = celle;
    tr.append(td);
  }
  return tr;
}

function tomRaekke(kolonner, tekst) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = kolonner;
  td.className = 'diskret';
  td.textContent = tekst;
  tr.append(td);
  return tr;
}

function formaterTid(timer) {
  if (timer === null) return '–';
  if (timer < 48) return `${tal(timer)} t`;
  return `${tal(Math.round((timer / 24) * 10) / 10)} dage`;
}

function vis(n) {
  const hvem = n.butik ? n.butik.navn : 'hele kæden';
  const periode =
    n.periode.fra || n.periode.til
      ? `fra ${n.periode.fra || 'start'} til ${n.periode.til || 'i dag'}`
      : 'hele perioden';
  document.getElementById('visningTekst').textContent = `Viser ${hvem}, ${periode}.`;

  document.getElementById('antalForespoergsler').textContent = tal(n.antalForespoergsler);
  document.getElementById('antalForsendelser').textContent = tal(n.antalForsendelser);
  document.getElementById('gnsTid').textContent = formaterTid(n.gnsTimerTilJa);

  // Andel af varerne, som en anden butik sagde ja til (på vej eller modtaget)
  const iAlt = Object.values(n.statusFordeling).reduce((a, b) => a + b, 0);
  const fundet = (n.statusFordeling.afventer_modtagelse || 0) + (n.statusFordeling.modtaget || 0);
  document.getElementById('andelFundet').textContent = iAlt ? `${Math.round((fundet / iAlt) * 100)} %` : '–';

  // Grafer (samme tal som tabellerne under dem)
  const valgt = (r) => Boolean(n.butik && r.butik.id === n.butik.id);
  soejlediagram(document.getElementById('grafSender'),
    n.senderMest.map((r) => ({ etiket: r.butik.navn, vaerdi: r.antal, fremhaev: valgt(r) })),
    { enhed: 'sendte varer' });
  soejlediagram(document.getElementById('grafModtager'),
    n.modtagerMest.map((r) => ({ etiket: r.butik.navn, vaerdi: r.antal, fremhaev: valgt(r) })),
    { enhed: 'modtagne varer' });
  cirkeldiagram(document.getElementById('grafStatus'),
    AFSLUTTET.map((a) => ({ etiket: a.tekst, vaerdi: n.statusFordeling[a.status] || 0, farve: a.farve })),
    { enhed: 'varer', tomTekst: 'Ingen afsluttede forløb i perioden.' });
  lodretSoejlediagram(document.getElementById('grafEfterspurgte'),
    n.mestEfterspurgte.map((v) => ({
      etiket: v.varenavn,
      undertekst: `Varenr. ${v.varenummer}\n${KATEGORI_TEKST[v.kategori]}`,
      vaerdi: v.antal,
    })),
    { enhed: 'ønsker', tomTekst: 'Ingen varer i perioden.' });

  // "Sender mest" og "modtager mest" viser altid alle 7 butikker. Den valgte butik fremhæves.
  for (const [id, liste] of [['senderMest', n.senderMest], ['modtagerMest', n.modtagerMest]]) {
    document.getElementById(id).replaceChildren(
      ...liste.map((r) => raekke([r.butik.navn, tal(r.antal)], n.butik && r.butik.id === n.butik.id))
    );
  }

  document.getElementById('statusFordeling').replaceChildren(
    ...AFSLUTTET.map(({ status, tekst }) => raekke([tekst, tal(n.statusFordeling[status] || 0)]))
  );

  document.getElementById('mestEfterspurgte').replaceChildren(
    ...(n.mestEfterspurgte.length
      ? n.mestEfterspurgte.map((v, i) =>
          raekke([i + 1, v.varenavn, v.varenummer || '–', KATEGORI_TEKST[v.kategori], tal(v.antal)]))
      : [tomRaekke(5, 'Ingen varer i perioden.')])
  );
}

async function hentNoegletal() {
  fejlboks.hidden = true;
  form.querySelectorAll('.felt').forEach((f) => f.classList.remove('fejl'));
  const params = new URLSearchParams();
  for (const navn of ['butik', 'fra', 'til']) if (form[navn].value) params.set(navn, form[navn].value);
  try {
    vis(await api(`/noegletal${params.size ? `?${params}` : ''}`));
  } catch (fejl) {
    fejlboks.textContent = fejl.message;
    fejlboks.hidden = false;
    if (fejl instanceof ApiFejl) {
      for (const { felt, besked } of fejl.felter) {
        form.querySelector(`[data-felt="${felt}"]`)?.classList.add('fejl');
        fejlboks.textContent += ` ${besked}.`;
      }
    }
  }
}

async function start() {
  let session;
  try {
    session = await api('/auth/mig');
  } catch {
    return; // 401 sender til login.html
  }
  if (session.rolle !== 'ledelse') {
    location.href = 'login.html'; // kun ledelsen (FR-003)
    return;
  }
  document.getElementById('lederNavn').textContent = session.navn;

  const butikker = await api('/butikker');
  for (const b of butikker) form.butik.append(new Option(b.navn, b.kode));

  form.addEventListener('change', hentNoegletal);
  await hentNoegletal();
}

document.getElementById('logUd').addEventListener('click', async () => {
  try {
    await api('/auth/logout', { metode: 'POST' });
  } finally {
    location.href = 'login.html';
  }
});

start();
