// LOGIKLAG / presentation: liste over butikker (T037). Kræver ikke login (bruges af login-siden).
const express = require('express');
const butikService = require('../business/butikService');

const router = express.Router();

router.get('/butikker', async (req, res, next) => {
  try {
    res.json(await butikService.hentAlle());
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
