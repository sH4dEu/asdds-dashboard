const express = require('express');
const { suggestFix, applyFix, approveDrift } = require('../controllers/fixController');

const router = express.Router();

router.get('/:id/suggest', suggestFix);
router.post('/:id/apply', applyFix);
router.put('/:id/approve', approveDrift);

module.exports = router;
