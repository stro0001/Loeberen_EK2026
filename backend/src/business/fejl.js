// LOGIKLAG / business: fejlklasser med dansk besked (T024).
// Fejlhandleren i app.js oversætter dem til HTTP-status og JSON { fejl, felter? }.

class AppFejl extends Error {
  constructor(besked, status) {
    super(besked);
    this.name = this.constructor.name;
    this.status = status;
  }
}

// 400: manglende eller ugyldige felter. `felter` = [{ felt, besked }]
class ValideringsFejl extends AppFejl {
  constructor(felter = [], besked = 'Der mangler oplysninger, eller nogle felter er ugyldige') {
    super(besked, 400);
    this.felter = felter;
  }
}

class IkkeLoggetPaaFejl extends AppFejl {
  constructor(besked = 'Du er ikke logget på') {
    super(besked, 401);
  }
}

class IngenAdgangFejl extends AppFejl {
  constructor(besked = 'Du har ikke adgang til denne funktion') {
    super(besked, 403);
  }
}

class IkkeFundetFejl extends AppFejl {
  constructor(besked = 'Findes ikke') {
    super(besked, 404);
  }
}

// 409: ulovlig statusovergang, fx at en anden butik allerede har svaret ja
class KonfliktFejl extends AppFejl {
  constructor(besked) {
    super(besked, 409);
  }
}

module.exports = { AppFejl, ValideringsFejl, IkkeLoggetPaaFejl, IngenAdgangFejl, IkkeFundetFejl, KonfliktFejl };

// 502: SMS-udbyderen svarede ikke, eller afviste beskeden. SMS'en er gemt med fejl og kan sendes igen.
class SmsFejl extends AppFejl {
  constructor(besked = "SMS'en blev ikke sendt. Prøv igen.") {
    super(besked, 502);
  }
}

module.exports.SmsFejl = SmsFejl;
