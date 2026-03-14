/**
 * JWT Authentication Middleware
 * Verifies Bearer token in Authorization header and attaches user info to request
 */

const jwt = require('jsonwebtoken');
const config = require('../config/constants');

/**
 * Verify JWT token from Authorization header
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
function authMiddleware(req, res, next) {
  try {
    // Extract token from Authorization header (Bearer scheme)
    const authHeader = req.header('Authorization');
    if (!authHeader) {
      return res.status(401).json({ 
        error: 'Authorization header missing',
        message: 'Bearer token required' 
      });
    }

    const token = authHeader.replace('Bearer ', '').trim();
    if (!token) {
      return res.status(401).json({ 
        error: 'Invalid token format',
        message: 'Bearer token required' 
      });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, config.JWT.SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ 
        error: 'Token expired',
        message: 'Please log in again' 
      });
    }
    if (err instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ 
        error: 'Invalid token',
        message: 'Token verification failed' 
      });
    }
    res.status(500).json({ 
      error: 'Authentication error',
      message: err.message 
    });
  }
}

module.exports = authMiddleware;
