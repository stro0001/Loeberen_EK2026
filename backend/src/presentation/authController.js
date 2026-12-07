// LOGIKLAG / presentation: login, log ud og "hvem er jeg" (T036, US1, FR-001)
const express = require('express');
const authService = require('../business/authService');
const { kraeverLogin } = require('./middleware/adgang');

const router = express.Router();

// Sessionen sendes til klienten i formatet Session fra openapi.yaml
const tilSession = (bruger) => ({ rolle: bruger.rolle, navn: bruger.navn, butik: bruger.butik });

router.post('/auth/login', async (req, res, next) => {
  try {
    const bruger = await authService.logPaa(req.body);
    // Ny session-id ved login (beskytter mod session fixation)
    req.session.regenerate((fejl) => {
      if (fejl) return next(fejl);
      req.session.bruger = bruger;
      res.json(tilSession(bruger));
    });
  } catch (fejl) {
    next(fejl);
  }
});

router.post('/auth/logout', (req, res, next) => {
  req.session.destroy((fejl) => {
    if (fejl) return next(fejl);
    res.clearCookie('connect.sid');
    res.status(204).end();
  });
});

router.get('/auth/mig', kraeverLogin, (req, res) => {
  res.json(tilSession(req.session.bruger));
});

module.exports = router;
