// PRÆSENTATIONSLAG: login-side (T039, US1 accept 1–2, US12)
import { api, ApiFejl } from './api.js';

const form = document.getElementById('loginForm');
const rolleFelt = document.getElementById('rolle');
const fejlboks = document.getElementById('fejlboks');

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

async function indlaesRoller() {
  try {
    const butikker = await api('/butikker');
    for (const butik of butikker) rolleFelt.append(new Option(butik.navn, butik.kode));
    rolleFelt.append(new Option('Ledelse', 'LEDELSE'));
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
    rolle: rolleFelt.value,
    navn: form.navn.value.trim(),
    password: form.password.value,
  };

  // Tjek i browseren først, så brugeren straks ser, hvad der mangler
  const mangler = [];
  if (!data.rolle) mangler.push({ felt: 'rolle', besked: 'Vælg din butik eller Ledelse' });
  if (!data.navn) mangler.push({ felt: 'navn', besked: 'Skriv dit navn' });
  if (!data.password) mangler.push({ felt: 'password', besked: 'Skriv et password' });
  if (mangler.length) return visFejl('Udfyld alle felter for at logge på', mangler);

  try {
    const session = await api('/auth/login', { metode: 'POST', data });
    location.href = sideForRolle(session.rolle);
  } catch (fejl) {
    visFejl(fejl.message, fejl instanceof ApiFejl ? fejl.felter : []);
  }
});

tjekSession();
indlaesRoller();
