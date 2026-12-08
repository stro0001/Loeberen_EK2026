// PRÆSENTATIONSLAG: login-side (T039, US1 accept 1–2, US12)
// Butik eller ledelse vælges med en knap. Som butik vælges butikken i listen; som ledelse sendes rollen LEDELSE.
import { api, ApiFejl } from './api.js';

const form = document.getElementById('loginForm');
const rolleFelt = document.getElementById('rolle');
const butikFelt = document.getElementById('butikFelt');
const fejlboks = document.getElementById('fejlboks');
let valgtRolle = 'butik';

const sideForRolle = (rolle) => (rolle === 'ledelse' ? 'ledelse.html' : 'butik.html');

function nulstilFejl() {
  fejlboks.hidden = true;
  fejlboks.replaceChildren();
  form.querySelectorAll('.felt').forEach((felt) => {
    felt.classList.remove('fejl');
    felt.querySelector('.feltfejl')?.remove();
  });
}

function visFejl(besked, felter = []) {
  fejlboks.textContent = besked;
  fejlboks.hidden = false;
  for (const { felt, besked: feltBesked } of felter) {
    const element = form.querySelector(`[data-felt="${felt}"]`);
    if (!element) continue;
    element.classList.add('fejl');
    const tekst = document.createElement('div');
    tekst.className = 'feltfejl';
    tekst.textContent = feltBesked;
    element.append(tekst);
  }
}

document.querySelectorAll('.segment button').forEach((knap) => {
  knap.addEventListener('click', () => {
    valgtRolle = knap.dataset.rolle;
    document.querySelectorAll('.segment button').forEach((k) => {
      k.classList.toggle('aktiv', k === knap);
      k.setAttribute('aria-selected', String(k === knap));
    });
    butikFelt.hidden = valgtRolle === 'ledelse';
    nulstilFejl();
  });
});

async function indlaesButikker() {
  try {
    const butikker = await api('/butikker');
    for (const butik of butikker) rolleFelt.append(new Option(butik.navn, butik.kode));
  } catch {
    visFejl('Kunne ikke hente butikkerne. Prøv at genindlæse siden.');
  }
}

// Er man allerede logget på, sendes man direkte videre
async function tjekSession() {
  try {
    const session = await api('/auth/mig');
    location.href = sideForRolle(session.rolle);
  } catch {
    // ikke logget på: bliv på login-siden
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  nulstilFejl();

  const data = {
    rolle: valgtRolle === 'ledelse' ? 'LEDELSE' : rolleFelt.value,
    navn: form.navn.value.trim(),
    password: form.password.value,
  };

  // Tjek i browseren først, så brugeren straks ser, hvad der mangler
  const mangler = [];
  if (!data.rolle) mangler.push({ felt: 'rolle', besked: 'Vælg din butik' });
  if (!data.navn) mangler.push({ felt: 'navn', besked: 'Skriv dit navn' });
  if (!data.password) mangler.push({ felt: 'password', besked: 'Skriv en adgangskode' });
  if (mangler.length) return visFejl('Udfyld alle felter for at logge ind', mangler);

  try {
    const session = await api('/auth/login', { metode: 'POST', data });
    location.href = sideForRolle(session.rolle);
  } catch (fejl) {
    visFejl(fejl.message, fejl instanceof ApiFejl ? fejl.felter : []);
  }
});

tjekSession();
indlaesButikker();
