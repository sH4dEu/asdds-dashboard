const express = require('express');
const { startScan, getScan, listScans, getReport, deleteScan } = require('../controllers/zapController');
const router = express.Router();

router.post('/start', startScan);
router.get('/scans', listScans);
router.get('/scans/:id', getScan);
router.get('/scans/:id/report', getReport);
router.delete('/scans/:id', deleteScan);

module.exports = router;
