import prisma from '../config/db.js';
import { scrapeGeneral } from '../services/scraper.js';

/**
 * Job diario: scrapear la tabla General del grupo e insertar un snapshot
 * deHoy (pts + plenos acumulados actuales) por cada participante.
 */
export async function scrapeJob() {
  console.log(`[⏰ Cron] Iniciando scrape ${new Date().toISOString()}`);

  const user = process.env.PRODE_USER;
  const pass = process.env.PRODE_PASS;
  const groupUrl =
    process.env.PRODE_GROUP_URL ||
    'https://prodeenlinea.com/Mundial-2026/grupos/31981-BlinkUP5';

  if (!user || !pass) {
    throw new Error('Faltan PRODE_USER/PRODE_PASS en variables de entorno');
  }

  const rows = await scrapeGeneral(groupUrl, user, pass);
  if (rows.length === 0) {
    console.log('[ℹ️ Cron] No se encontraron filas. Abortando.');
    return { inserted: 0, updated: 0, date: null };
  }

  // Fecha del snapshot = hoy (UTC, dia del partido)
  /*const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const fecha = date.toISOString().slice(5, 10).replace('-', '/'); // "DD/MM"
*/
  const now = new Date();
  
  const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
  });
  
  const [year, month, day] = formatter.format(now).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const fecha = `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
  
  let inserted = 0;
  let updated = 0;

  for (const r of rows) {
    // Asegurar participante (crear si no existe)
    const participant = await prisma.participant.upsert({
      where: { name: r.usuario },
      update: {},
      create: { name: r.usuario, sort: 999 },
    });

    const pts = parseInt(r.pts, 10) || 0;
    const plenos = parseInt(r.plenos, 10) || 0;

    // timestamp "2026-07-02T00:00:00Z": coincide con el que se usa para el job
    const existing = await prisma.ranking.findUnique({
      where: { unique_participant_date: { participantId: participant.id, date } },
    });

    const v = await prisma.ranking.upsert({
      where: { unique_participant_date: { participantId: participant.id, date } },
      update: { pts, plenos, fecha },
      create: { participantId: participant.id, date, fecha, pts, plenos },
    });

    if (existing) updated++;
    else inserted++;
  }

  console.log(`[✅ Cron] Snapshot ${fecha}: ${inserted} nuevos, ${updated} actualizados.`);
  return { inserted, updated, date: fecha };
}
