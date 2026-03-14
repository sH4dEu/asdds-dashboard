const express = require('express');
const { listAlerts, ackAlert, dismissAlert, createAlertHandler, bulkAction } = require('../controllers/alertController');
const router = express.Router();

router.get('/', listAlerts);
router.post('/create', createAlertHandler);
router.post('/:id/ack', ackAlert);
router.post('/:id/dismiss', dismissAlert);
router.post('/bulk', bulkAction);

module.exports = router;
