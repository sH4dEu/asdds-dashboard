/**
 * Global Constants and Configuration
 * Centralized configuration for the Asset Drift Detection System
 */

module.exports = {
  // Server Configuration
  SERVER: {
    PORT: process.env.PORT || 3000,
    ENV: process.env.NODE_ENV || 'development'
  },

  // Database Configuration
  DATABASE: {
    URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asdds',
    OPTIONS: {
      useNewUrlParser: true,
      useUnifiedTopology: true
    }
  },

  // JWT Configuration
  JWT: {
    SECRET: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
    EXPIRES_IN: '1h'
  },

  // Rate Limiting
  RATE_LIMIT: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 1000 // Increased for development/testing
  },

  // Logging
  LOGGING: {
    LEVEL: process.env.LOG_LEVEL || 'info',
    AUDIT_LOG_PATH: 'logs/audit.log',
    LOG_DIR: 'logs'
  },

  // Notifications
  NOTIFICATIONS: {
    WEBHOOK_URL: process.env.ALERT_WEBHOOK,
    SENDGRID_API_KEY: process.env.SENDGRID_API_KEY,
    SENDGRID_FROM: process.env.ALERT_EMAIL_FROM,
    SENDGRID_TO: process.env.ALERT_EMAIL_TO,
    TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
    TWILIO_FROM: process.env.TWILIO_FROM,
    TWILIO_TO: process.env.ALERT_SMS_TO
  },

  // ZAP Configuration
  ZAP: {
    HOST: process.env.ZAP_HOST || '127.0.0.1',
    PORT: process.env.ZAP_PORT || 8080,
    API_KEY: process.env.ZAP_API_KEY || '',
    ENABLED: process.env.ZAP_ENABLED !== 'false'
  },

  // Security
  SECURITY: {
    BCRYPT_ROUNDS: 10,
    OTP_WINDOW: 1,
    BRUTE_FORCE_THRESHOLD: 10,
    SUSPICIOUS_AUTH_THRESHOLD: 3
  },

  // Scanner Configuration
  SCANNER: {
    MAX_PAGES: 50,
    TIMEOUT_MS: 5000,
    NAVIGATION_TIMEOUT_MS: 7000,
    PORT_SCAN_TIMEOUT: 800,
    COMMON_PORTS: [22, 21, 23, 25, 53, 80, 110, 143, 443, 465, 587, 3306, 5432, 3389, 8080, 8443],
    PORT_PROBE_CONCURRENCY: 6,
    CRAWL_CONCURRENCY: 4,
    BLOCK_RESOURCE_TYPES: ['image', 'stylesheet', 'font', 'media', 'websocket']
  },

  // API Endpoints
  API: {
    BASE_PATH: '/api',
    AUTH: '/api/auth',
    BASELINE: '/api/baseline',
    SCAN: '/api/scan',
    DRIFT: '/api/drift',
    FIX: '/api/fix',
    ALERTS: '/api/alerts',
    ATTACK_SURFACE: '/api/attack-surface',
    ZAP: '/api/zap',
    SCANNER: '/api/scanner'
  },

  // User Roles
  USER_ROLES: {
    ADMIN: 'admin',
    VIEWER: 'viewer'
  },

  // Drift and Issue Severity Levels
  SEVERITY_LEVELS: ['low', 'medium', 'high', 'critical'],

  // Alert Status Types
  ALERT_STATUS: ['open', 'acknowledged', 'dismissed'],

  // Change Types for Drifts
  CHANGE_TYPES: {
    OPEN_PORT: 'open_port',
    VULNERABILITY: 'vulnerability',
    SYSTEM_VULNERABILITY: 'system_vulnerability',
    ADDITION: 'addition',
    REMOVAL: 'removal',
    MODIFICATION: 'modification'
  }
};
