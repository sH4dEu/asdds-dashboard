/**
 * Asset Drift Detection System - Main Server
 * Comprehensive security and asset drift detection platform
 * 
 * Features:
 * - Authentication with OTP verification
 * - Asset baseline management
 * - Automated system scanning and drift detection
 * - Alert management and notifications
 * - Attack surface mapping
 * - OWASP ZAP integration
 * - Lightweight and advanced security scanning
 */

const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const winston = require('winston');
const cron = require('node-cron');
const path = require('path');
const fs = require('fs');
const { startScheduler } = require('./utils/scheduler');
const cors = require('cors');
const assetRoutes = require('./routes/assets');
// Load environment variables
dotenv.config();

// Import configuration and logger
const config = require('./config/constants');

// Import route handlers
const authRoutes = require('./routes/auth');
const baselineRoutes = require('./routes/baseline');
const scanRoutes = require('./routes/scan');
const driftRoutes = require('./routes/drift');
const fixRoutes = require('./routes/fix');
const alertsRoutes = require('./routes/alerts');
const attackSurfaceRoutes = require('./routes/attackSurface');
const zapRoutes = require('./routes/zap');
const scannerRoutes = require('./routes/scanner');

// Import controllers for scheduled tasks
const { scanAndDetectDrifts } = require('./controllers/scanController');
const { detectAttacks } = require('./controllers/alertController');

// Initialize Express app
const app = express();
app.use(cors());
app.use('/api/assets', assetRoutes);
// ============================================================================
// INITIALIZATION: Setup directories and logger
// ============================================================================

/**
 * Initialize logging directory and clear audit log on startup
 */
function initializeDirectories() {
  const logDir = config.LOGGING.LOG_DIR;
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }
  const auditLogPath = config.LOGGING.AUDIT_LOG_PATH;
  if (fs.existsSync(auditLogPath)) {
    fs.truncateSync(auditLogPath);
  }
}

/**
 * Initialize Winston logger for audit trail
 */
function initializeLogger() {
  return winston.createLogger({
    level: config.LOGGING.LEVEL,
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
    transports: [
      new winston.transports.File({ filename: config.LOGGING.AUDIT_LOG_PATH }),
      ...(config.SERVER.ENV === 'development' ? [new winston.transports.Console()] : [])
    ]
  });
}

initializeDirectories();
const logger = initializeLogger();

// ============================================================================
// MIDDLEWARE: Security, parsing, and logging
// ============================================================================

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Security headers with Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      scriptSrcAttr: ["'unsafe-inline'"]
    }
  }
}));

// Rate limiting middleware
const limiter = rateLimit({
  windowMs: config.RATE_LIMIT.WINDOW_MS,
  max: config.RATE_LIMIT.MAX_REQUESTS,
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Audit logging middleware
app.use((req, res, next) => {
  logger.info({
    method: req.method,
    url: req.url,
    ip: req.ip,
    timestamp: new Date().toISOString()
  });
  next();
});

// ============================================================================
// DATABASE: Connect to MongoDB
// ============================================================================

/**
 * Initialize MongoDB connection with error handling
 */
async function initializeDatabase() {
  try {
    await mongoose.connect(config.DATABASE.URI, config.DATABASE.OPTIONS);

    logger.info('✓ MongoDB connected successfully');

    startScheduler();
    initializeScheduledTasks();   // MOVE HERE

  } catch (error) {
    logger.error(`✗ MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
}

initializeDatabase();

// ============================================================================
// ROUTES: API endpoints
// ============================================================================

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    environment: config.SERVER.ENV 
  });
});

// API Routes
app.use(config.API.AUTH, authRoutes);
app.use(config.API.BASELINE, baselineRoutes);
app.use(config.API.SCAN, scanRoutes);
app.use(config.API.DRIFT, driftRoutes);
app.use(config.API.FIX, fixRoutes);
app.use(config.API.ALERTS, alertsRoutes);
app.use(config.API.ATTACK_SURFACE, attackSurfaceRoutes);
app.use(config.API.ZAP, zapRoutes);
app.use(config.API.SCANNER, scannerRoutes);
app.use('/api/agent', require('./routes/agent'));
// ============================================================================
// STATIC FILES: Serve frontend
// ============================================================================

app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views/index.html'));
});

// ============================================================================
// SCHEDULED TASKS: Automated scanning and monitoring
// ============================================================================

/**
 * Initialize scheduled tasks for automated scanning and threat detection
 */
function initializeScheduledTasks() {
  // Full system scan every hour
  cron.schedule('0 * * * *', () => {
    logger.info('Starting scheduled system scan...');
    scanAndDetectDrifts().catch(err => {
      logger.error('Scheduled scan failed:', err.message);
    });
  });

  // Attack/brute force detection every 5 minutes
  cron.schedule('*/5 * * * *', () => {
    logger.info('Running attack detection analysis...');
    detectAttacks().catch(err => {
      logger.error('Attack detection failed:', err.message);
    });
  });

  logger.info('✓ Scheduled tasks initialized');
}



// ============================================================================
// ERROR HANDLING: Global error handler
// ============================================================================

/**
 * Global error handling middleware
 */
app.use((err, req, res, next) => {
  logger.error({
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });
  
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    ...(config.SERVER.ENV === 'development' && { stack: err.stack })
  });
});

// ============================================================================
// 404 HANDLER
// ============================================================================

app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// ============================================================================
// SERVER START
// ============================================================================

/**
 * Start the Express server
 */
const PORT = config.SERVER.PORT;
app.listen(PORT, () => {
  logger.info(`
╔════════════════════════════════════════════════════════════╗
║  Asset Drift Detection System                              ║
║  Server started successfully                               ║
║  Port: ${PORT}                                                     ║
║  Environment: ${config.SERVER.ENV}                                      ║
║  Access: http://localhost:${PORT}                              ║
╚════════════════════════════════════════════════════════════╝
  `);
});
