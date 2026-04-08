/**
 * Logger System Index
 * Centralized logging and debugging utilities
 */

const { Debug, DebugConfig, ModuleDebugger, debug } = require('@/logger/debug');
const { Logger, LoggerConfig, LogLevel, LogLevelNames, logger } = require('@/logger/logger');

/**
 * Create module-specific loggers
 */
const createModuleLogger = (moduleName) => {
  return logger.child({ module: moduleName });
};

/**
 * Create module-specific debuggers
 */
const createModuleDebugger = (moduleName) => {
  return debug.create(moduleName);
};

/**
 * Express middleware for request logging
 */
const requestLogger = (req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.httpRequest(req, res, duration);
  });

  next();
};

/**
 * Error logging middleware
 */
const errorLogger = (err, req, res, next) => {
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
  });

  next(err);
};

/**
 * Database query logger
 */
const dbLogger = {
  log: (operation, table, query, duration, error = null) => {
    logger.database(operation, table, query, duration, error);
  },
};

/**
 * Authentication logger
 */
const authLogger = {
  login: (userId, success, meta = {}) => {
    logger.auth('LOGIN', userId, success, meta);
  },

  logout: (userId, meta = {}) => {
    logger.auth('LOGOUT', userId, true, meta);
  },

  tokenRefresh: (userId, success, meta = {}) => {
    logger.auth('TOKEN_REFRESH', userId, success, meta);
  },

  passwordReset: (userId, success, meta = {}) => {
    logger.auth('PASSWORD_RESET', userId, success, meta);
  },
};

/**
 * Business logic logger
 */
const businessLogger = {
  log: (event, data = {}) => {
    logger.business(event, data);
  },
};

/**
 * Performance logger
 */
const performanceLogger = {
  log: (operation, duration, meta = {}) => {
    logger.performance(operation, duration, meta);
  },
};

/**
 * Security logger
 */
const securityLogger = {
  log: (event, meta = {}) => {
    logger.security(event, meta);
  },
};

module.exports = {
  // Core logger
  logger,
  Logger,
  LoggerConfig,
  LogLevel,
  LogLevelNames,

  // Debug utilities
  debug,
  Debug,
  DebugConfig,
  ModuleDebugger,

  // Module-specific utilities
  createModuleLogger,
  createModuleDebugger,

  // Middleware
  requestLogger,
  errorLogger,

  // Specialized loggers
  dbLogger,
  authLogger,
  businessLogger,
  performanceLogger,
  securityLogger,
};
