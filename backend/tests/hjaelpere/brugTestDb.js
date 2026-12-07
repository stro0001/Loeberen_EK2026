// Køres før hver integrationstest (jest.config.js): integrationstests må aldrig røre den rigtige database.
if (!process.env.TEST_DB_HOST) {
  throw new Error('TEST_DB_HOST mangler. Kør testene med docker compose (se quickstart.md).');
}
process.env.DB_HOST = process.env.TEST_DB_HOST;
