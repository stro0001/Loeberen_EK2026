// LOGIKLAG / presentation: adgangskontrol ud fra rollen i sessionen (T025, FR-003, research R7)
const { IkkeLoggetPaaFejl, IngenAdgangFejl } = require('../../business/fejl');

function kraeverLogin(req, res, next) {
  if (!req.session?.bruger) return next(new IkkeLoggetPaaFejl());
  next();
}

// Kun butiksroller: kundesedler, forespørgsler, svar, modtagelse og SMS
function kraeverButik(req, res, next) {
  if (!req.session?.bruger) return next(new IkkeLoggetPaaFejl());
  if (req.session.bruger.rolle !== 'butik') {
    return next(new IngenAdgangFejl('Kun butikker har adgang til denne funktion'));
  }
  next();
}

// Kun ledelsen: nøgletal
function kraeverLedelse(req, res, next) {
  if (!req.session?.bruger) return next(new IkkeLoggetPaaFejl());
  if (req.session.bruger.rolle !== 'ledelse') {
    return next(new IngenAdgangFejl('Kun ledelsen har adgang til nøgletallene'));
  }
  next();
}

module.exports = { kraeverLogin, kraeverButik, kraeverLedelse };
