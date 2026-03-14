const express = require('express');
const router = express.Router();

const { getAttackSurface } = require('../controllers/attackSurfaceController');
const apiKeyAuth = require('../middleware/auth');
const Asset = require('../models/Asset');

/**
 * GET attack surface (existing functionality)
 * Used by dashboard (JWT auth or public view)
 */
router.get('/', getAttackSurface);

/**
 * POST register new asset (API key based)
 * Used by companies for integration
 */
router.post('/asset', apiKeyAuth, async (req, res) => {
  try {
    const { type, value, scanIntervalMinutes } = req.body;

    if (!type || !value) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'type and value are required'
      });
    }

    if (scanIntervalMinutes && scanIntervalMinutes > 10) {
      return res.status(400).json({
        error: 'Invalid scan interval',
        message: 'Maximum allowed interval is 10 minutes'
      });
    }

    const asset = new Asset({
      companyId: req.company.id,
      type,
      value,
      scanIntervalMinutes
    });

    await asset.save();

    res.status(201).json({
      message: 'Asset registered successfully',
      asset
    });

  } catch (err) {
    res.status(500).json({
      error: 'Asset registration failed',
      message: err.message
    });
  }
});

module.exports = router;