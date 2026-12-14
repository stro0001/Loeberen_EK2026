// LOGIKLAG / presentation: varekatalog (FR-011b). Adgang: kraeverButik i routes.js.
const express = require('express');
const vareService = require('../business/vareService');

const router = express.Router();

// Forslag, mens varenavnet skrives på kundesedlen (op til 20 varer med navn og stylenr)
router.get('/varer', async (req, res, next) => {
  try {
    res.json(await vareService.soeg(req.query.soeg));
  } catch (fejl) {
    next(fejl);
  }
});

// Slå et stylenr op, når det skrives på kundesedlen
router.get('/varer/:stylenr', async (req, res, next) => {
  try {
    res.json(await vareService.hent(req.params.stylenr));
  } catch (fejl) {
    next(fejl);
  }
});

// Ret et forkert varenavn. Gælder alle steder, stylenummeret bruges. Varer fra varesortimentet er låst.
router.patch('/varer/:stylenr', async (req, res, next) => {
  try {
    res.json(await vareService.retNavn(req.session.bruger, req.params.stylenr, req.body, new Date()));
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
