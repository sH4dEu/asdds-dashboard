const express = require('express');
const apiKeyAuth = require('../middleware/auth');
const Asset = require('../models/Asset');

const router = express.Router();

/**
 * Register asset using API key
 */
router.post('/register-asset', apiKeyAuth, async (req, res) => {
  try {
    const { type, value, scanIntervalMinutes } = req.body;

    if (!type || !value) {
      return res.status(400).json({ error: 'type and value are required' });
    }

    const asset = await Asset.create({
      companyId: req.company.id,     // 🔐 auto-bound
      type,
      value,
      scanIntervalMinutes: Math.min(scanIntervalMinutes || 10, 10),
      active: true
    });

    res.json({
      message: 'Asset registered',
      assetId: asset._id
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;