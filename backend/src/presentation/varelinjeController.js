// LOGIKLAG / presentation: handlinger på en vare (T056 US5: svar, T074 US8: modtaget).
// Adgang: kraeverButik i routes.js.
const express = require('express');
const svarService = require('../business/svarService');
const statusService = require('../business/statusService');

const router = express.Router();

router.post('/varelinjer/:id/svar', async (req, res, next) => {
  try {
    res.status(201).json(await svarService.svar(req.session.bruger, Number(req.params.id), req.body, new Date()));
  } catch (fejl) {
    next(fejl);
  }
});

router.post('/varelinjer/:id/modtaget', async (req, res, next) => {
  try {
    res.json(await statusService.markerModtaget(req.session.bruger, Number(req.params.id), new Date()));
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
