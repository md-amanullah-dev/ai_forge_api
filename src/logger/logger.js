/**
 * Centralized Logger System
 * Provides consistent logging across the application
 */

const fs = require('node:fs');
const path = require('node:path');

const ENV = require('@/config/env');

/**
 * Log Levels
 */
const LogLevel = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3,
  TRACE: 4,
};

/**
 * Log Level Names
 */
const LogLevelNames = {
  [LogLevel.ERROR]: 'ERROR',
  [LogLevel.WARN]: 'WARN',
  [LogLevel.INFO]: 'INFO',
  [LogLevel.DEBUG]: 'DEBUG',
  [LogLevel.TRACE]: 'TRACE',
};

/**
 * Colors for console output
 */
const Colors = {
  ERROR: '\x1b[31m', // Red
  WARN: '\x1b[33m', // Yellow
  INFO: '\x1b[36m', // Cyan
  DEBUG: '\x1b[35m', // Magenta
  TRACE: '\x1b[90m', // Gray
  RESET: '\x1b[0m', // Reset
};

/**
 * Logger Configuration
 */
class LoggerConfig {
  constructor() {
    this.enabled = this.getEnabledFlag();
    this.level = this.getLogLevel();
    // Disable console logging by default in production; allow override via LOG_TO_CONSOLE=true
    this.enableConsole = this.enabled && (ENV.LOGGING.TO_CONSOLE ? true : ENV.NODE_ENV !== 'production');
    // Disable file logging by default in production; allow override via LOG_TO_FILE=true
    this.enableFile = this.enabled && (ENV.LOGGING.TO_FILE ? true : ENV.NODE_ENV !== 'production');
    this.logDir = path.join(process.cwd(), 'logs');
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
    this.maxFiles = 5;
    this.dateFormat = 'YYYY-MM-DD HH:mm:ss.SSS';
  }

  getEnabledFlag() {
    // If explicitly set via LOG_ENABLED use that; default to true
    if (typeof ENV.LOGGING.ENABLED === 'boolean') return ENV.LOGGING.ENABLED;
    return true;
  }

  getLogLevel() {
    const envLevel = ENV.LOGGING.LEVEL;
    if (envLevel === 'OFF' || this.getEnabledFlag() === false) {
      // Use a very high level to effectively disable all logs
      return Number.POSITIVE_INFINITY;
    }
    switch (envLevel) {
      case 'ERROR':
        return LogLevel.ERROR;
      case 'WARN':
        return LogLevel.WARN;
      case 'INFO':
        return LogLevel.INFO;
      case 'DEBUG':
        return LogLevel.DEBUG;
      case 'TRACE':
        return LogLevel.TRACE;
      default:
        return ENV.NODE_ENV === 'production' ? LogLevel.INFO : LogLevel.DEBUG;
    }
  }
}

/**
 * Main Logger Class
 */
class Logger {
  constructor(config = new LoggerConfig()) {
    this.config = config;
    this.ensureLogDirectory();
  }

  /**
   * Ensure log directory exists
   */
  ensureLogDirectory() {
    if (this.config.enableFile && !fs.existsSync(this.config.logDir)) {
      fs.mkdirSync(this.config.logDir, { recursive: true });
    }
  }

  /**
   * Format timestamp
   */
  formatTimestamp() {
    const now = new Date();
    return now.toISOString().replace('T', ' ').replace('Z', '');
  }

  /**
   * Format log message
   */
  formatMessage(level, message, meta = {}) {
    const timestamp = this.formatTimestamp();
    const levelName = LogLevelNames[level];
    const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';

    return `[${timestamp}] [${levelName}] ${message}${metaStr}`;
  }

  /**
   * Write to console with colors
   */
  writeToConsole(level, formattedMessage) {
    if (!this.config.enableConsole) return;

    const levelName = LogLevelNames[level];
    const color = Colors[levelName] || Colors.RESET;
    const reset = Colors.RESET;

    console.log(`${color}${formattedMessage}${reset}`);
  }

  /**
   * Write to file
   */
  writeToFile(level, formattedMessage) {
    if (!this.config.enableFile) return;

    try {
      const levelName = LogLevelNames[level];
      const filename = `${levelName.toLowerCase()}.log`;
      const filepath = path.join(this.config.logDir, filename);

      fs.appendFileSync(filepath, formattedMessage + '\n');
    } catch (error) {
      console.error('Failed to write to log file:', error.message);
    }
  }

  /**
   * Core logging method
   */
  log(level, message, meta = {}) {
    if (!this.config.enabled) return;
    if (level > this.config.level) return;

    const formattedMessage = this.formatMessage(level, message, meta);

    this.writeToConsole(level, formattedMessage);
    this.writeToFile(level, formattedMessage);
  }

  /**
   * Error logging
   */
  error(message, meta = {}) {
    this.log(LogLevel.ERROR, message, meta);
  }

  /**
   * Warning logging
   */
  warn(message, meta = {}) {
    this.log(LogLevel.WARN, message, meta);
  }

  /**
   * Info logging
   */
  info(message, meta = {}) {
    this.log(LogLevel.INFO, message, meta);
  }

  /**
   * Debug logging
   */
  debug(message, meta = {}) {
    this.log(LogLevel.DEBUG, message, meta);
  }

  /**
   * Trace logging
   */
  trace(message, meta = {}) {
    this.log(LogLevel.TRACE, message, meta);
  }

  /**
   * Always log regardless of enabled flags or level
   */
  always(message, meta = {}, level = LogLevel.INFO) {
    const formattedMessage = this.formatMessage(level, message, meta);

    // Force console output
    try {
      const levelName = LogLevelNames[level];
      const color = Colors[levelName] || Colors.RESET;
      const reset = Colors.RESET;
      console.log(`${color}${formattedMessage}${reset}`);
    } catch (_) {}

    // File output only if file logging is enabled in config
    if (this.config.enableFile) {
      try {
        const levelName = LogLevelNames[level];
        const filename = `${levelName.toLowerCase()}.log`;
        const filepath = path.join(this.config.logDir, filename);
        if (!fs.existsSync(this.config.logDir)) {
          fs.mkdirSync(this.config.logDir, { recursive: true });
        }
        fs.appendFileSync(filepath, formattedMessage + '\n');
      } catch (error) {
        try {
          console.error('Failed to write startup log:', error.message);
        } catch (_) {}
      }
    }
  }

  /**
   * Log HTTP requests
   */
  httpRequest(req, res, responseTime) {
    const meta = {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      responseTime: `${responseTime}ms`,
      userAgent: req.get('User-Agent'),
      ip: req.ip || req.connection.remoteAddress,
    };

    const level = res.statusCode >= 400 ? LogLevel.ERROR : LogLevel.INFO;
    this.log(level, `${req.method} ${req.url} ${res.statusCode}`, meta);
  }

  /**
   * Log database operations
   */
  database(operation, table, query, duration, error = null) {
    const meta = {
      operation,
      table,
      query: query.substring(0, 200), // Truncate long queries
      duration: `${duration}ms`,
      error: error ? error.message : null,
    };

    const level = error ? LogLevel.ERROR : LogLevel.DEBUG;
    this.log(level, `DB ${operation} on ${table}`, meta);
  }

  /**
   * Log authentication events
   */
  auth(event, userId, success, meta = {}) {
    const authMeta = {
      event,
      userId,
      success,
      ...meta,
    };

    const level = success ? LogLevel.INFO : LogLevel.WARN;
    this.log(level, `Auth ${event}`, authMeta);
  }

  /**
   * Log business logic events
   */
  business(event, data = {}) {
    this.log(LogLevel.INFO, `Business: ${event}`, data);
  }

  /**
   * Log performance metrics
   */
  performance(operation, duration, meta = {}) {
    const perfMeta = {
      operation,
      duration: `${duration}ms`,
      ...meta,
    };

    const level = duration > 1000 ? LogLevel.WARN : LogLevel.DEBUG;
    this.log(level, `Performance: ${operation}`, perfMeta);
  }

  /**
   * Log security events
   */
  security(event, meta = {}) {
    this.log(LogLevel.WARN, `Security: ${event}`, meta);
  }

  /**
   * Create child logger with additional context
   */
  child(context) {
    return new ChildLogger(this, context);
  }
}

/**
 * Child Logger for additional context
 */
class ChildLogger {
  constructor(parent, context) {
    this.parent = parent;
    this.context = context;
  }

  log(level, message, meta = {}) {
    const combinedMeta = { ...this.context, ...meta };
    this.parent.log(level, message, combinedMeta);
  }

  error(message, meta = {}) {
    this.log(LogLevel.ERROR, message, meta);
  }

  warn(message, meta = {}) {
    this.log(LogLevel.WARN, message, meta);
  }

  info(message, meta = {}) {
    this.log(LogLevel.INFO, message, meta);
  }

  debug(message, meta = {}) {
    this.log(LogLevel.DEBUG, message, meta);
  }

  trace(message, meta = {}) {
    this.log(LogLevel.TRACE, message, meta);
  }
}

// Create default logger instance
const logger = new Logger();

module.exports = {
  Logger,
  LoggerConfig,
  LogLevel,
  LogLevelNames,
  logger,
};
