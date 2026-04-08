/**
 * Debug Utility
 * Provides debugging capabilities and development tools
 */

const ENV = require('@/config/env');

const { logger } = require('@/logger/logger');

/**
 * Debug Configuration
 */
class DebugConfig {
  constructor() {
    // Explicit DEBUG_ENABLED env overrides default behavior; default enabled in non-production
    this.enabled = typeof ENV.DEBUG.ENABLED === 'boolean' ? ENV.DEBUG.ENABLED : ENV.NODE_ENV !== 'production';
    this.showStack = ENV.NODE_ENV === 'development';
    this.maxDepth = 3;
    this.maxArrayLength = 10;
  }
}

/**
 * Debug Utility Class
 */
class Debug {
  constructor(config = new DebugConfig()) {
    this.config = config;
    this.debuggers = new Map();
  }

  /**
   * Create a debugger for a specific module
   */
  create(namespace) {
    if (!this.config.enabled) {
      return () => {}; // No-op function in production
    }

    if (!this.debuggers.has(namespace)) {
      this.debuggers.set(namespace, new ModuleDebugger(namespace, this.config));
    }

    return this.debuggers.get(namespace);
  }

  /**
   * Log debug information
   */
  log(message, data = null) {
    if (!this.config.enabled) return;

    if (data !== null) {
      logger.debug(message, { data: this.sanitizeData(data) });
    } else {
      logger.debug(message);
    }
  }

  /**
   * Log error with stack trace
   */
  error(message, error = null) {
    if (!this.config.enabled) return;

    const errorData = error
      ? {
          message: error.message,
          stack: this.config.showStack ? error.stack : undefined,
          name: error.name,
        }
      : null;

    logger.error(message, errorData);
  }

  /**
   * Log performance timing
   */
  time(label) {
    if (!this.config.enabled) return;

    console.time(label);
  }

  timeEnd(label) {
    if (!this.config.enabled) return;

    console.timeEnd(label);
  }

  /**
   * Log memory usage
   */
  memory() {
    if (!this.config.enabled) return;

    const usage = process.memoryUsage();
    logger.debug('Memory Usage', {
      rss: `${Math.round(usage.rss / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(usage.heapTotal / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(usage.heapUsed / 1024 / 1024)} MB`,
      external: `${Math.round(usage.external / 1024 / 1024)} MB`,
    });
  }

  /**
   * Log environment information
   */
  environment() {
    if (!this.config.enabled) return;

    logger.debug('Environment Info', {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      pid: process.pid,
      uptime: `${Math.round(process.uptime())}s`,
      env: ENV.NODE_ENV,
    });
  }

  /**
   * Sanitize data for logging (remove sensitive information)
   */
  sanitizeData(data, depth = 0) {
    if (depth > this.config.maxDepth) {
      return '[Max Depth Reached]';
    }

    if (data === null || data === undefined) {
      return data;
    }

    if (typeof data === 'string' || typeof data === 'number' || typeof data === 'boolean') {
      return data;
    }

    if (Array.isArray(data)) {
      if (data.length > this.config.maxArrayLength) {
        return data
          .slice(0, this.config.maxArrayLength)
          .map((item) => this.sanitizeData(item, depth + 1))
          .concat([`... and ${data.length - this.config.maxArrayLength} more items`]);
      }
      return data.map((item) => this.sanitizeData(item, depth + 1));
    }

    if (typeof data === 'object') {
      const sanitized = {};
      const sensitiveKeys = ['password', 'token', 'secret', 'key', 'auth', 'authorization'];

      for (const [key, value] of Object.entries(data)) {
        if (sensitiveKeys.some((sensitive) => key.toLowerCase().includes(sensitive))) {
          sanitized[key] = '[REDACTED]';
        } else {
          sanitized[key] = this.sanitizeData(value, depth + 1);
        }
      }

      return sanitized;
    }

    return data;
  }

  /**
   * Create a debug group
   */
  group(label) {
    if (!this.config.enabled) return;

    console.group(label);
  }

  groupEnd() {
    if (!this.config.enabled) return;

    console.groupEnd();
  }

  /**
   * Assert condition
   */
  assert(condition, message) {
    if (!this.config.enabled) return;

    if (!condition) {
      logger.error(`Assertion failed: ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }
}

/**
 * Module-specific debugger
 */
class ModuleDebugger {
  constructor(namespace, config) {
    this.namespace = namespace;
    this.config = config;
  }

  log(message, data = null) {
    if (!this.config.enabled) return;

    const fullMessage = `[${this.namespace}] ${message}`;
    if (data !== null) {
      logger.debug(fullMessage, { data: this.sanitizeData(data) });
    } else {
      logger.debug(fullMessage);
    }
  }

  error(message, error = null) {
    if (!this.config.enabled) return;

    const fullMessage = `[${this.namespace}] ${message}`;
    const errorData = error
      ? {
          message: error.message,
          stack: this.config.showStack ? error.stack : undefined,
          name: error.name,
        }
      : null;

    logger.error(fullMessage, errorData);
  }

  warn(message, data = null) {
    if (!this.config.enabled) return;

    const fullMessage = `[${this.namespace}] ${message}`;
    if (data !== null) {
      logger.warn(fullMessage, { data: this.sanitizeData(data) });
    } else {
      logger.warn(fullMessage);
    }
  }

  info(message, data = null) {
    if (!this.config.enabled) return;

    const fullMessage = `[${this.namespace}] ${message}`;
    if (data !== null) {
      logger.info(fullMessage, { data: this.sanitizeData(data) });
    } else {
      logger.info(fullMessage);
    }
  }

  sanitizeData(data) {
    const debug = new Debug(this.config);
    return debug.sanitizeData(data);
  }
}

// Create default debug instance
const debug = new Debug();

module.exports = {
  Debug,
  DebugConfig,
  ModuleDebugger,
  debug,
};
