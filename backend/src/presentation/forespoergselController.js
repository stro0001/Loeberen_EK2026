// LOGIKLAG / presentation: indgående forespørgsler (T055, US5). Adgang: kraeverButik i routes.js.
const express = require('express');
const forespoergselService = require('../business/forespoergselService');

const router = express.Router();

router.get('/forespoergsler', async (req, res, next) => {
  try {
    res.json(await forespoergselService.hentTilButik(req.session.bruger));
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
