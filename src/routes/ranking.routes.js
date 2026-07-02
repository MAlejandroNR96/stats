const express = require('express');
const router = express.Router();

const rankingController = require('../controllers/ranking.controller');

router.get('/ranking', rankingController.getRanking);
router.get('/participants', rankingController.getParticipants);

module.exports = router;