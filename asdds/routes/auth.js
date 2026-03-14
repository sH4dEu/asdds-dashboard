const express = require('express');
const { register, login, verifyOTP } = require('../controllers/authControllers');
const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/verify', verifyOTP);

module.exports = router;
