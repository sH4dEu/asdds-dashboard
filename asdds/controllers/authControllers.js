/**
 * Authentication Controller
 * Handles user registration, login, OTP verification, and token management
 */

const User = require('../models/User');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const bcrypt = require('bcrypt');
const config = require('../config/constants');
const { validateRequired, APIError } = require('../utils/helpers');
const crypto = require('crypto');

/**
 * Register a new user
 */
exports.register = async (req, res) => {
  try {
    const { username, password, role } = req.body;

    validateRequired(req.body, ['username', 'password']);

    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(409).json({
        error: 'User already exists',
        message: 'Username is already taken'
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        error: 'Weak password',
        message: 'Password must be at least 8 characters long'
      });
    }

    const otpSecret = speakeasy.generateSecret({
      name: `ASDDS (${username})`,
      length: 20
    });

    const apiKey = crypto.randomBytes(32).toString('hex');

    const user = new User({
      username,
      password,
      role: role || config.USER_ROLES.VIEWER,
      otpSecret: otpSecret.base32,
      apiKey
    });

    await user.save();

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user._id,
        username: user.username,
        role: user.role
      },
      apiKey,
      note_api: 'Save this API key securely. It will not be shown again!',
      otpSecret: otpSecret.base32,
      message_: 'Save this secret in a secure location for 2FA'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Registration failed',
      message: error.message
    });
  }
};

/**
 * User login - returns OTP token for verification
 */
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    validateRequired(req.body, ['username', 'password']);

    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Username or password is incorrect'
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Username or password is incorrect'
      });
    }

    const otpToken = speakeasy.totp({
      secret: user.otpSecret,
      encoding: 'base32'
    });

    res.json({
      message: 'OTP sent. Please verify to complete login.',
      userId: user._id,
      otpToken,
      note: 'Please verify with your authenticator app or check your email/SMS'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Login failed',
      message: error.message
    });
  }
};

/**
 * Verify OTP and return JWT token
 */
exports.verifyOTP = async (req, res) => {
  try {
    const { userId, otp } = req.body;

    validateRequired(req.body, ['userId', 'otp']);

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const verified = speakeasy.totp.verify({
      secret: user.otpSecret,
      encoding: 'base32',
      token: otp,
      window: config.SECURITY.OTP_WINDOW
    });

    if (!verified) {
      return res.status(401).json({
        error: 'Invalid OTP',
        message: 'OTP verification failed. Please try again.'
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        role: user.role
      },
      config.JWT.SECRET,
      { expiresIn: config.JWT.EXPIRES_IN }
    );

    res.json({
      message: 'Authentication successful',
      token,
      user: {
        id: user._id,
        username: user.username,
        role: user.role
      }
    });

  } catch (error) {
    res.status(500).json({
      error: 'OTP verification failed',
      message: error.message
    });
  }
};

/**
 * Refresh JWT token
 */
exports.refreshToken = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        role: user.role
      },
      config.JWT.SECRET,
      { expiresIn: config.JWT.EXPIRES_IN }
    );

    res.json({
      message: 'Token refreshed',
      token
    });

  } catch (error) {
    res.status(500).json({
      error: 'Token refresh failed',
      message: error.message
    });
  }
};