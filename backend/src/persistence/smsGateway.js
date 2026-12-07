// LOGIKLAG / persistence: afsendelse af SMS via HTTP (T020, constitution 3.5, contracts/sms-simulator.md)
// Backend kender kun SMS_API_URL og SMS_API_KEY. En rigtig udbyder kræver kun ændringer her og i .env.

const AFSENDER = 'Loeberen';
const TIMEOUT_MS = 5000;

async function send({ til, tekst }) {
  let svar;
  try {
    svar = await fetch(`${process.env.SMS_API_URL}/api/sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Api-Key': process.env.SMS_API_KEY || '' },
      body: JSON.stringify({ til, afsender: AFSENDER, tekst }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (fejl) {
    throw new Error('SMS-tjenesten svarede ikke. Prøv igen senere.');
  }

  if (!svar.ok) {
    let detalje = '';
    try {
      detalje = (await svar.json()).fejl || '';
    } catch {
      // ingen JSON i svaret
    }
    throw new Error(`SMS'en blev ikke sendt (${svar.status}${detalje ? `: ${detalje}` : ''}).`);
  }
  return svar.json(); // { id, modtaget }
}

module.exports = { send };
