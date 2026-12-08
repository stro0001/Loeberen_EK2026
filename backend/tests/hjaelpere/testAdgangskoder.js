// Testopsætning: alle 8 roller får adgangskoden 'test', så testene ikke afhænger af den rigtige .env.
// Overskriver eventuelle ADGANGSKODE_-værdier fra .env i testprocessen.
const { hashAdgangskode } = require('../../src/business/adgangskode');

const TEST_HASH = hashAdgangskode('test');
for (const rolle of ['KBH', 'LY', 'HILL', 'RO', 'VE', 'AAL', 'AAR', 'LEDELSE']) {
  process.env[`ADGANGSKODE_${rolle}`] = TEST_HASH;
}
