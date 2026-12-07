// LOGIKLAG / presentation: kundesedler (T045 US2, T069 US7). Adgang: kraeverButik i routes.js.
const express = require('express');
const kundeseddelService = require('../business/kundeseddelService');

const router = express.Router();

router.post('/kundesedler', async (req, res, next) => {
  try {
    res.status(201).json(await kundeseddelService.opret(req.session.bruger, req.body, new Date()));
  } catch (fejl) {
    next(fejl);
  }
});

// US7: min butiks egne kundesedler med status pr. vare
router.get('/kundesedler', async (req, res, next) => {
  try {
    res.json(await kundeseddelService.hentEgne(req.session.bruger, req.query.status));
  } catch (fejl) {
    next(fejl);
  }
});

router.get('/kundesedler/:id', async (req, res, next) => {
  try {
    res.json(await kundeseddelService.hent(req.session.bruger, Number(req.params.id)));
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
