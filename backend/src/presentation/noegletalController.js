// LOGIKLAG / presentation: ledelsens nøgletal (T096 US13, US14). Adgang: kraeverLedelse i routes.js.
const express = require('express');
const noegletalService = require('../business/noegletalService');

const router = express.Router();

router.get('/noegletal', async (req, res, next) => {
  try {
    const { fra, til, butik } = req.query;
    res.json(await noegletalService.hent({ fra, til, butikKode: butik }));
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
