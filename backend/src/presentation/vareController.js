// LOGIKLAG / presentation: varekatalog (FR-011b). Adgang: kraeverButik i routes.js.
const express = require('express');
const vareService = require('../business/vareService');

const router = express.Router();

// Slå et varenummer op, når det skrives på kundesedlen
router.get('/varer/:varenummer', async (req, res, next) => {
  try {
    res.json(await vareService.hent(req.params.varenummer));
  } catch (fejl) {
    next(fejl);
  }
});

// Ret et forkert varenavn. Gælder alle steder, varenummeret bruges.
router.patch('/varer/:varenummer', async (req, res, next) => {
  try {
    res.json(await vareService.retNavn(req.session.bruger, req.params.varenummer, req.body, new Date()));
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
