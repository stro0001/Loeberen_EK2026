// Laver adgangskoder til butikkerne og ledelsen (fokusområde 9).
//
//   node scripts/lavAdgangskoder.js            nye tilfældige koder til alle 8 roller
//   node scripts/lavAdgangskoder.js RO          ny tilfældig kode til én rolle (fx efter et læk)
//   node scripts/lavAdgangskoder.js RO <kode>   hash af en kode, man selv har valgt
//
// Klarteksten vises KUN her i terminalen. Giv den til butikken, og indsæt ADGANGSKODE_-linjerne i .env.
// Genstart derefter backend: docker compose up -d backend
const crypto = require('node:crypto');
const { hashAdgangskode } = require('../src/business/adgangskode');

const ROLLER = ['KBH', 'LY', 'HILL', 'RO', 'VE', 'AAL', 'AAR', 'LEDELSE'];
const [rolleArg, kodeArg] = process.argv.slice(2);
const roller = rolleArg ? [rolleArg.toUpperCase()] : ROLLER;

// Fx "loeb-7k2m-x9qa": let at læse op, 40 bits tilfældighed
const tilfaeldigKode = () => {
  const tegn = 'abcdefghjkmnpqrstuvwxyz23456789';
  const blok = () => Array.from(crypto.randomBytes(4), (b) => tegn[b % tegn.length]).join('');
  return `loeb-${blok()}-${blok()}`;
};

const env = [];
console.log('\nAdgangskoder (gem dem et sikkert sted, de kan ikke findes igen):');
for (const rolle of roller) {
  const kode = kodeArg ?? tilfaeldigKode();
  console.log(`  ${rolle.padEnd(8)} ${kode}`);
  env.push(`ADGANGSKODE_${rolle}=${hashAdgangskode(kode)}`);
}
console.log('\nIndsæt i .env:\n');
console.log(env.join('\n'));
