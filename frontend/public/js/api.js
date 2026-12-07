// PRÆSENTATIONSLAG: fælles fetch-wrapper til backend (T030).
// Frontend kender kun /api og taler aldrig direkte med databasen (constitution 3.1).

export class ApiFejl extends Error {
  constructor(status, besked, felter = []) {
    super(besked);
    this.status = status;
    this.felter = felter;
  }
}

// api('/kundesedler', { metode: 'POST', data: {...} })
export async function api(sti, { metode = 'GET', data } = {}) {
  const svar = await fetch(`/api${sti}`, {
    method: metode,
    credentials: 'same-origin',
    headers: data !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });

  if (svar.status === 401 && !location.pathname.endsWith('login.html')) {
    location.href = 'login.html';
    throw new ApiFejl(401, 'Du er ikke logget på');
  }

  if (svar.status === 204) return null;

  let krop = null;
  try {
    krop = await svar.json();
  } catch {
    // tomt svar
  }

  if (!svar.ok) {
    throw new ApiFejl(svar.status, krop?.fejl || 'Der opstod en fejl. Prøv igen.', krop?.felter || []);
  }
  return krop;
}
