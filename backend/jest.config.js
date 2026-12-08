// Testopsætning (T032, research R12)
// unit: business-laget med falske repositories, ingen database.
// integration: Supertest + MySQL i db-test. Køres i serie (--runInBand i package.json).
module.exports = {
  projects: [
    {
      displayName: 'unit',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/unit/**/*.test.js'],
      setupFiles: ['<rootDir>/tests/hjaelpere/testAdgangskoder.js'],
    },
    {
      displayName: 'integration',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/integration/**/*.test.js'],
      // Peger DB_HOST på db-test, før persistence/db.js indlæses
      setupFiles: ['<rootDir>/tests/hjaelpere/brugTestDb.js', '<rootDir>/tests/hjaelpere/testAdgangskoder.js'],
    },
  ],
};
