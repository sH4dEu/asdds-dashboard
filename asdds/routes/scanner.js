const express = require('express');
const { startScan, getScan, listScans, getScanReport } = require('../controllers/lightweightScannerController');
const router = express.Router();

router.post('/start', startScan);
router.get('/scans', listScans);
router.get('/scans/:id', getScan);
router.get('/scans/:id/report', getScanReport);

module.exports = router;
