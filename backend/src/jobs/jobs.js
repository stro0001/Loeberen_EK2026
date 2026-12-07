// LOGIKLAG / jobs: tidsstyrede jobs (T088 US11, T109 US16, research R9)
// Kører én gang ved opstart og derefter efter JOB_CRON (standard kl. 02:00 hver nat).
// Jobs kalder kun business-laget.
const cron = require('node-cron');
const udloebService = require('../business/udloebService');
const anonymiseringService = require('../business/anonymiseringService');

async function koerAlle() {
  const nu = new Date();
  try {
    const udloeb = await udloebService.koer(nu);
    console.log(`Job: udløb kørt (${udloeb.kundesedler.length} kundesedler berørt)`);
  } catch (fejl) {
    console.error('Job: udløb fejlede:', fejl.message);
  }
  try {
    const anonymisering = await anonymiseringService.koer(nu);
    console.log(`Job: anonymisering kørt (${anonymisering.antalAnonymiseret} kundesedler)`);
  } catch (fejl) {
    console.error('Job: anonymisering fejlede:', fejl.message);
  }
}

function startJobs() {
  const udtryk = process.env.JOB_CRON || '0 2 * * *';
  koerAlle();
  cron.schedule(udtryk, koerAlle, { timezone: process.env.TZ || 'Europe/Copenhagen' });
  console.log(`Jobs planlagt efter "${udtryk}"`);
}

module.exports = { startJobs, koerAlle };
