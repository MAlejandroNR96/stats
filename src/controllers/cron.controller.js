const { scrapeJob } = require('../jobs/scrapeJob');

const scrapeRanking = async (req, res) => {
  const cronSecret = req.headers['x-cron-secret'];

  if (!cronSecret || cronSecret !== process.env.CRON_SECRET) {
    return res.status(401).json({ success: false, message: 'No autorizado.' });
  }

  try {
    const result = await scrapeJob();
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error('[❌ Cron Error]', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = { scrapeRanking };