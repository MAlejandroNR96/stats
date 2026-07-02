const prisma = require('../config/db');

/**
 * GET /api/ranking
 * Devuelve el ranking completo en formato JSON pivoteado por fecha,
 * igual que el excel original:
 *   [ { fecha: "18/06", CFVELEZM_pts: 10, CFVELEZM_pl: 0, ALEJANDRO_P_pts: 9, ... }, ... ]
 */
const getRanking = async (req, res) => {
  try {
    const participants = await prisma.participant.findMany({
      orderBy: { sort: 'asc' },
    });
    const rankings = await prisma.ranking.findMany({
      orderBy: { date: 'asc' },
      include: { participant: true },
    });

    // Agrupar por fecha (date -> { participantName: { pts, plenos } })
    const byDate = new Map();
    for (const r of rankings) {
      const key = r.date.toISOString();
      if (!byDate.has(key)) byDate.set(key, { date: r.date, fecha: r.fecha, map: {} });
      byDate.get(key).map[r.participant.name] = { pts: r.pts, plenos: r.plenos };
    }

    const rows = [...byDate.values()]
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .map((entry) => {
        const row = { fecha: entry.fecha };
        for (const p of participants) {
          const v = entry.map[p.name] ?? { pts: 0, plenos: 0 };
          row[`${p.name}_pts`] = v.pts;
          row[`${p.name}_pl`] = v.plenos;
        }
        return row;
      });

    return res.status(200).json(rows);
  } catch (error) {
    console.error('[❌ getRanking]', error);
    return res.status(500).json({ error: 'Error al obtener el ranking' });
  }
};

/**
 * GET /api/participants
 * Lista de participantes (ordenados por sort).
 */
const getParticipants = async (req, res) => {
  try {
    const participants = await prisma.participant.findMany({
      orderBy: { sort: 'asc' },
      select: { id: true, name: true, sort: true },
    });
    return res.status(200).json(participants);
  } catch (error) {
    console.error('[❌ getParticipants]', error);
    return res.status(500).json({ error: 'Error al obtener participantes' });
  }
};

module.exports = { getRanking, getParticipants };