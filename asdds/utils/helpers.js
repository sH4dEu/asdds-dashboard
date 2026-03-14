/**
 * Utility Functions and Error Handlers
 * Common utilities for error handling, logging, and response formatting
 */

/**
 * Custom API Error Class
 */
class APIError extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = 'APIError';
    this.status = status;
    this.details = details;
  }
}

/**
 * Standardized successful response format
 * @param {*} data - Response data payload
 * @param {string} message - Optional success message
 * @returns {Object} Formatted response object
 */
function successResponse(data, message = 'Success') {
  return {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  };
}

/**
 * Standardized error response format
 * @param {string} message - Error message
 * @param {number} status - HTTP status code
 * @param {*} details - Additional error details
 * @returns {Object} Formatted error response
 */
function errorResponse(message, status = 500, details = null) {
  return {
    success: false,
    error: message,
    status,
    ...(details && { details }),
    timestamp: new Date().toISOString()
  };
}

/**
 * Async error wrapper to catch errors in route handlers
 * @param {Function} fn - Async function to wrap
 * @returns {Function} Express middleware that handles errors
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Validate required request body fields
 * @param {Object} body - Request body
 * @param {string[]} requiredFields - Array of required field names
 * @throws {APIError} If any required field is missing
 * @returns {boolean} True if all fields present
 */
function validateRequired(body, requiredFields) {
  const missing = requiredFields.filter(field => !body[field]);
  if (missing.length > 0) {
    throw new APIError(
      `Missing required fields: ${missing.join(', ')}`,
      400,
      { missing }
    );
  }
  return true;
}

/**
 * Validate request body structure using a schema
 * @param {Object} body - Request body to validate
 * @param {Object} schema - Validation schema object with field names and types
 * @throws {APIError} If validation fails
 * @returns {boolean} True if valid
 */
function validateSchema(body, schema) {
  for (const [field, rules] of Object.entries(schema)) {
    const value = body[field];
    
    if (rules.required && (value === undefined || value === null || value === '')) {
      throw new APIError(`Field '${field}' is required`, 400);
    }
    
    if (value !== undefined && rules.type && typeof value !== rules.type) {
      throw new APIError(
        `Field '${field}' must be of type ${rules.type}`,
        400
      );
    }
    
    if (value !== undefined && rules.enum && !rules.enum.includes(value)) {
      throw new APIError(
        `Field '${field}' must be one of: ${rules.enum.join(', ')}`,
        400
      );
    }
    
    if (value !== undefined && rules.minLength && value.length < rules.minLength) {
      throw new APIError(
        `Field '${field}' must be at least ${rules.minLength} characters`,
        400
      );
    }
  }
  return true;
}

/**
 * Check user authorization by role
 * @param {string} userRole - User's role
 * @param {string|string[]} allowedRoles - Allowed role(s)
 * @throws {APIError} If user is not authorized
 * @returns {boolean} True if authorized
 */
function checkAuthorization(userRole, allowedRoles) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  if (!roles.includes(userRole)) {
    throw new APIError('Access denied. Insufficient permissions.', 403);
  }
  return true;
}

/**
 * Safely parse and validate MongoDB ObjectId
 * @param {string} id - ID string to validate
 * @throws {APIError} If ID is invalid
 * @returns {boolean} True if valid
 */
function validateObjectId(id) {
  if (!id || typeof id !== 'string' || id.length !== 24 || !/^[0-9a-f]+$/.test(id)) {
    throw new APIError('Invalid ID format', 400);
  }
  return true;
}

/**
 * Rate limiting utility - track requests by IP
 * @param {string} ip - Client IP address
 * @param {number} maxRequests - Max requests allowed
 * @param {number} windowMs - Time window in milliseconds
 * @returns {Object} Rate limit info { allowed, remaining, reset }
 */
function checkRateLimit(ip, maxRequests = 10, windowMs = 60000) {
  // This is a simplified implementation
  // In production, use redis or a dedicated rate limiting library
  if (!global.rateLimits) {
    global.rateLimits = {};
  }
  
  const now = Date.now();
  const key = ip;
  
  if (!global.rateLimits[key]) {
    global.rateLimits[key] = { count: 0, resetAt: now + windowMs };
  }
  
  const record = global.rateLimits[key];
  
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + windowMs;
  }
  
  const allowed = record.count < maxRequests;
  record.count++;
  
  return {
    allowed,
    remaining: Math.max(0, maxRequests - record.count),
    resetAt: record.resetAt,
    retryAfter: allowed ? null : Math.ceil((record.resetAt - now) / 1000)
  };
}

/**
 * Safely parse JSON string with error handling
 * @param {string} jsonStr - JSON string to parse
 * @param {*} defaultValue - Default value if parsing fails
 * @returns {*} Parsed object or defaultValue
 */
function safeJSONParse(jsonStr, defaultValue = null) {
  try {
    return JSON.parse(jsonStr);
  } catch (e) {
    return defaultValue;
  }
}

/**
 * Format error messages for API responses
 * @param {Error} error - Error object
 * @returns {string} Formatted error message
 */
function formatErrorMessage(error) {
  if (error instanceof APIError) {
    return error.message;
  }
  if (error.message) {
    return error.message;
  }
  return 'An unexpected error occurred';
}

module.exports = {
  APIError,
  successResponse,
  errorResponse,
  asyncHandler,
  validateRequired,
  validateSchema,
  checkAuthorization,
  validateObjectId,
  checkRateLimit,
  safeJSONParse,
  formatErrorMessage
};
