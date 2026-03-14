const express = require('express');
const { listDrifts, approveDrift, clearAllDrifts } = require('../controllers/driftController');

const router = express.Router();

router.get('/list', listDrifts);
router.put('/:id/approve', approveDrift);
router.delete('/clear/all', clearAllDrifts);
module.exports = router;
