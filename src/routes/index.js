const express = require('express');
const router = express.Router();

const rankingRoutes = require('./ranking.routes');
const cronRoutes = require('./cron.routes');
const pingRoutes = require('./ping.routes');

router.use('/api', rankingRoutes);
router.use('/cron', cronRoutes);
router.use('/', pingRoutes);

module.exports = router;