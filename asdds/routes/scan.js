const express = require('express');
const { startScan, streamScan } = require('../controllers/scanController');
const webScanner = require('../controllers/webScanner');
const apiKeyAuth = require('../middleware/auth');
const router = express.Router();

router.post('/start', apiKeyAuth, startScan);
router.post('/progress', apiKeyAuth, streamScan);

// Web (ZAP-like) scanner endpoints
router.post('/web/start',apiKeyAuth ,webScanner.startWebScan);
router.get('/web/report', webScanner.getLastReport);
router.get('/web/export', webScanner.exportReport);
router.get('/web/runs', webScanner.listRuns);
router.get('/web/runs/:id', webScanner.getRun);
router.get('/web/runs/:id/tool/:tool', webScanner.getRunTool);

module.exports = router;
