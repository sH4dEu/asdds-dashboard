const express = require('express');
const { createBaseline, updateBaseline } = require('../controllers/baselineController');

const router = express.Router();

router.post('/create', createBaseline);
router.put('/update', updateBaseline);

module.exports = router;
