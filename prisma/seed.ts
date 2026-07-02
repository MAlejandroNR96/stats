import prisma from '../src/config/db.js';

// Datos del excel actual (data.xlsx) como seed inicial.
// Cada entrada: { fecha: "DD/MM", pts: {[participant]: number}, plenos: {[participant]: number} }
const PARTICIPANTS = [
  'CFVELEZM',
  'ALEJANDRO_P',
  'ALEJANDRO_N',
  'ULIOCES',
  'ALEJANDRO_S',
];

// anio del campeonato para interpretar "DD/MM"
const YEAR = 2026;

type RowSeed = { fecha: string; pts: Record<string, number>; plenos: Record<string, number> };

const SEED: RowSeed[] = [
  { fecha: '18/06', pts: { CFVELEZM: 10, ALEJANDRO_P: 9, ALEJANDRO_N: 10, ULIOCES: 7, ALEJANDRO_S: 5 },
    plenos: { CFVELEZM: 0, ALEJANDRO_P: 0, ALEJANDRO_N: 1, ULIOCES: 0, ALEJANDRO_S: 0 } },
  { fecha: '19/06', pts: { CFVELEZM: 22, ALEJANDRO_P: 18, ALEJANDRO_N: 19, ULIOCES: 16, ALEJANDRO_S: 8 },
    plenos: { CFVELEZM: 0, ALEJANDRO_P: 0, ALEJANDRO_N: 1, ULIOCES: 0, ALEJANDRO_S: 0 } },
  { fecha: '22/06', pts: { CFVELEZM: 61, ALEJANDRO_P: 48, ALEJANDRO_N: 49, ULIOCES: 49, ALEJANDRO_S: 27 },
    plenos: { CFVELEZM: 2, ALEJANDRO_P: 1, ALEJANDRO_N: 2, ULIOCES: 0, ALEJANDRO_S: 0 } },
  { fecha: '23/06', pts: { CFVELEZM: 74, ALEJANDRO_P: 56, ALEJANDRO_N: 62, ULIOCES: 65, ALEJANDRO_S: 39 },
    plenos: { CFVELEZM: 2, ALEJANDRO_P: 1, ALEJANDRO_N: 3, ULIOCES: 2, ALEJANDRO_S: 1 } },
  { fecha: '24/06', pts: { CFVELEZM: 86, ALEJANDRO_P: 68, ALEJANDRO_N: 73, ULIOCES: 76, ALEJANDRO_S: 53 },
    plenos: { CFVELEZM: 3, ALEJANDRO_P: 1, ALEJANDRO_N: 3, ULIOCES: 2, ALEJANDRO_S: 2 } },
  { fecha: '25/06', pts: { CFVELEZM: 105, ALEJANDRO_P: 84, ALEJANDRO_N: 87, ULIOCES: 87, ALEJANDRO_S: 62 },
    plenos: { CFVELEZM: 5, ALEJANDRO_P: 1, ALEJANDRO_N: 3, ULIOCES: 2, ALEJANDRO_S: 2 } },
  { fecha: '26/06', pts: { CFVELEZM: 115, ALEJANDRO_P: 98, ALEJANDRO_N: 97, ULIOCES: 98, ALEJANDRO_S: 67 },
    plenos: { CFVELEZM: 5, ALEJANDRO_P: 2, ALEJANDRO_N: 3, ULIOCES: 3, ALEJANDRO_S: 2 } },
  { fecha: '29/06', pts: { CFVELEZM: 146, ALEJANDRO_P: 133, ALEJANDRO_N: 129, ULIOCES: 134, ALEJANDRO_S: 93 },
    plenos: { CFVELEZM: 5, ALEJANDRO_P: 4, ALEJANDRO_N: 4, ULIOCES: 5, ALEJANDRO_S: 2 } },
  { fecha: '30/06', pts: { CFVELEZM: 154, ALEJANDRO_P: 136, ALEJANDRO_N: 135, ULIOCES: 140, ALEJANDRO_S: 93 },
    plenos: { CFVELEZM: 6, ALEJANDRO_P: 4, ALEJANDRO_N: 5, ULIOCES: 6, ALEJANDRO_S: 2 } },
  { fecha: '01/07', pts: { CFVELEZM: 164, ALEJANDRO_P: 148, ALEJANDRO_N: 149, ULIOCES: 149, ALEJANDRO_S: 100 },
    plenos: { CFVELEZM: 8, ALEJANDRO_P: 4, ALEJANDRO_N: 7, ULIOCES: 7, ALEJANDRO_S: 2 } },
  { fecha: '02/07', pts: { CFVELEZM: 173, ALEJANDRO_P: 158, ALEJANDRO_N: 160, ULIOCES: 158, ALEJANDRO_S: 107 },
    plenos: { CFVELEZM: 9, ALEJANDRO_P: 4, ALEJANDRO_N: 7, ULIOCES: 7, ALEJANDRO_S: 2 } },
];

function parseFechatoDate(fecha: string, year = YEAR): Date {
  const [d, m] = fecha.split('/').map(Number);
  return new Date(Date.UTC(year, m - 1, d));
}

async function main() {
  console.log('Seeding...');

  // 1. Participantes (orden = aparicion en el excel)
  for (let i = 0; i < PARTICIPANTS.length; i++) {
    await prisma.participant.upsert({
      where: { name: PARTICIPANTS[i] },
      update: { sort: i },
      create: { name: PARTICIPANTS[i], sort: i },
    });
  }

  const participants = await prisma.participant.findMany();
  const byName = Object.fromEntries(participants.map((p) => [p.name, p.id]));

  // 2. Rankings por fecha (upsert por [participantId, date])
  for (const row of SEED) {
    const date = parseFechatoDate(row.fecha);
    for (const name of PARTICIPANTS) {
      const pts = row.pts[name] ?? 0;
      const plenos = row.plenos[name] ?? 0;
      const pid = byName[name];
      await prisma.ranking.upsert({
        where: { unique_participant_date: { participantId: pid, date } },
        update: { pts, plenos, fecha: row.fecha },
        create: { participantId: pid, date, fecha: row.fecha, pts, plenos },
      });
    }
  }

  console.log(`Seed OK: ${PARTICIPANTS.length} participantes, ${SEED.length * PARTICIPANTS.length} rankings.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });