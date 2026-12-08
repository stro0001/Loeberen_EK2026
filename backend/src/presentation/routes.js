// LOGIKLAG / presentation: central router under /api (T026)
// Adgangen styres her pr. sti, så hver story kun skal registrere sin controller nedenfor.
const express = require('express');
const { kraeverButik, kraeverLedelse } = require('./middleware/adgang');

// Adgang (FR-003). Monteres i app.js FØR kontraktvalideringen, så en forkert rolle altid giver 401/403.
const adgang = express.Router();
adgang.use(['/kundesedler', '/forespoergsler', '/varelinjer', '/varer', '/notifikationer', '/sms'], kraeverButik);
adgang.use('/noegletal', kraeverLedelse);

const router = express.Router();

router.get('/health', (req, res) => res.json({ status: 'ok' }));

// Controllere. Hver story tilføjer sin linje her (tilføj nye linjer, omskriv ikke de eksisterende).
router.use(require('./authController')); // US1, US12
router.use(require('./butikController')); // US1
router.use(require('./kundeseddelController')); // US2, US7
router.use(require('./forespoergselController')); // US5, US6
router.use(require('./varelinjeController')); // US5, US8
router.use(require('./notifikationController')); // US7
router.use(require('./smsController')); // US9, US10
router.use(require('./noegletalController')); // US13, US14
router.use(require('./vareController')); // US3 (FR-011b varekatalog)

module.exports = { routes: router, adgang };
