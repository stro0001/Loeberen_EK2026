// LOGIKLAG / presentation: notifikationer (T067, US7). Adgang: kraeverButik i routes.js.
const express = require('express');
const notifikationService = require('../business/notifikationService');

const router = express.Router();

router.get('/notifikationer', async (req, res, next) => {
  try {
    const kunUlaeste = req.query.ulaest === true || req.query.ulaest === 'true';
    res.json(await notifikationService.hent(req.session.bruger, kunUlaeste));
  } catch (fejl) {
    next(fejl);
  }
});

router.post('/notifikationer/:id/laest', async (req, res, next) => {
  try {
    await notifikationService.markerLaest(req.session.bruger, Number(req.params.id));
    res.status(204).end();
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
