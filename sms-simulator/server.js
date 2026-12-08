// EKSTERN TJENESTE: simuleret SMS-udbyder (T021, constitution 3.5, contracts/sms-simulator.md)
// Opfører sig som en rigtig SMS-gateway: backend sender HTTP + JSON med en API-nøgle.
// Beskederne gemmes kun i hukommelsen og vises i telefon-indbakken på GET /.
const path = require('path');
const express = require('express');

const PORT = 4000;
const API_KEY = process.env.SMS_API_KEY || '';
const FEJL_RATE = Number(process.env.SMS_FEJL_RATE || 0);

const beskeder = [];
let naesteId = 1;

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/sms', (req, res) => {
  if (!API_KEY || req.get('X-Api-Key') !== API_KEY) {
    return res.status(401).json({ fejl: 'Ugyldig API-nøgle' });
  }

  const { til, afsender, tekst } = req.body || {};
  // Dansk nummer (8 cifre) eller + og landekode, ligesom en rigtig udbyder
  if (typeof til !== 'string' || !/^(\d{8}|\+\d{8,15})$/.test(til)) {
    return res.status(400).json({ fejl: 'Ugyldigt nummer' });
  }
  if (typeof afsender !== 'string' || afsender.length < 1 || afsender.length > 11) {
    return res.status(400).json({ fejl: 'Afsender skal være 1-11 tegn' });
  }
  if (typeof tekst !== 'string' || tekst.length < 1 || tekst.length > 640) {
    return res.status(400).json({ fejl: 'Tekst skal være 1-640 tegn' });
  }

  // Fejlsimulering: en andel af kaldene afvises, så "prøv igen" kan afprøves
  if (FEJL_RATE > 0 && Math.random() < FEJL_RATE) {
    return res.status(503).json({ fejl: 'Tjenesten er midlertidigt utilgængelig' });
  }

  const besked = {
    id: `sms_${naesteId++}`,
    til: til.startsWith('+') ? til : `+45${til}`,
    afsender,
    tekst,
    modtaget: new Date().toISOString(),
  };
  beskeder.push(besked);
  console.log(`SMS til ${besked.til}: ${tekst}`);
  return res.status(201).json({ id: besked.id, modtaget: besked.modtaget });
});

// Alle beskeder, nyeste først (bruges af indbakken og i tests)
app.get('/api/sms', (req, res) => {
  res.json([...beskeder].reverse());
});

app.listen(PORT, () => {
  console.log(`sms-simulator kører på port ${PORT} (fejlrate ${FEJL_RATE})`);
});
