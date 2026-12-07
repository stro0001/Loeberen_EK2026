// Hjælper til integrationstests (T034): en Supertest-agent, der er logget på og husker session-cookien.
const request = require('supertest');
const { lavApp } = require('../../src/app');

// rolleKode: butik.kode (fx 'RO') eller 'LEDELSE'
async function logPaaSom(rolleKode, navn = 'Testbruger') {
  const agent = request.agent(lavApp());
  const svar = await agent.post('/api/auth/login').send({ rolle: rolleKode, navn, password: 'test' });
  if (svar.status !== 200) {
    throw new Error(`Login som ${rolleKode} fejlede (${svar.status}): ${JSON.stringify(svar.body)}`);
  }
  return agent;
}

module.exports = { logPaaSom };
