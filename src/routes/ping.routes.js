const express = require('express');
const router = express.Router();

router.get('/ping', (req, res) => {
  res.status(200).json({ ok: true, ts: new Date().toISOString() });
});

module.exports = router;