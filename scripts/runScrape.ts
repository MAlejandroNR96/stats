/**
 * Entry point standalone para el job de scrape.
 * Uso:
 *   npx tsx scripts/runScrape.ts
 *
 * Diseñado para ser ejecutado por un scheduler externo
 * (GitHub Actions, Render Cron Job, etc.) sin HTTP.
 */
import prisma from '../src/config/db.js';
import { scrapeJob } from '../src/jobs/scrapeJob.js';

async function main() {
  const result = await scrapeJob();
  console.log('Result:', result);
}

main()
  .catch((e) => {
    console.error('[runScrape] Error:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });