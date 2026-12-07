// LOGIKLAG / presentation: SMS til kunden (T079, US9, US10). Adgang: kraeverButik i routes.js.
const express = require('express');
const smsService = require('../business/smsService');

const router = express.Router();

router.get('/kundesedler/:id/sms-udkast', async (req, res, next) => {
  try {
    res.json(await smsService.lavUdkast(req.session.bruger, Number(req.params.id)));
  } catch (fejl) {
    next(fejl);
  }
});

router.post('/kundesedler/:id/sms', async (req, res, next) => {
  try {
    const sms = await smsService.sendAfhentning(req.session.bruger, Number(req.params.id), req.body || {}, new Date());
    res.status(201).json(sms);
  } catch (fejl) {
    next(fejl);
  }
});

router.post('/sms/:id/gensend', async (req, res, next) => {
  try {
    res.json(await smsService.gensend(req.session.bruger, Number(req.params.id), new Date()));
  } catch (fejl) {
    next(fejl);
  }
});

module.exports = router;
