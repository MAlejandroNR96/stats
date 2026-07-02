const express = require('express');
const router = express.Router();

const cronController = require('../controllers/cron.controller');

// POST /api/cron/scrape  -> dispara el job diario (protegido con x-cron-secret)
router.post('/scrape', cronController.scrapeRanking);

module.exports = router;