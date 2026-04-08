const { exec } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const util = require('node:util');

const execAsync = util.promisify(exec);

const pool = require('@/config/db');
const ENV = require('@/config/env');

const { logger } = require('@/logger');

/**
 * Health Check Utility
 * Comprehensive health checks for database, external services, and system resources
 */
class HealthCheckUtil {
  constructor() {
    this.checks = new Map();
    this.registerDefaultChecks();
  }

  /**
   * Register default health checks
   */
  registerDefaultChecks() {
    this.registerCheck('database', this.checkDatabase.bind(this));
    this.registerCheck('filesystem', this.checkFilesystem.bind(this));
    this.registerCheck('memory', this.checkMemory.bind(this));
    this.registerCheck('cpu', this.checkCPU.bind(this));
    this.registerCheck('uptime', this.checkUptime.bind(this));
  }

  /**
   * Register a custom health check
   * @param {string} name - Check name
   * @param {Function} checkFunction - Check function
   */
  registerCheck(name, checkFunction) {
    this.checks.set(name, checkFunction);
  }

  /**
   * Run all health checks
   * @param {Object} options - Check options
   * @param {Array} options.include - Specific checks to include
   * @param {Array} options.exclude - Checks to exclude
   * @returns {Promise<Object>} - Health check results
   */
  async runHealthChecks(options = {}) {
    const { include = [], exclude = [] } = options;

    const checksToRun =
      include.length > 0
        ? include.filter((name) => this.checks.has(name))
        : Array.from(this.checks.keys()).filter((name) => !exclude.includes(name));

    const results = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      checks: {},
      summary: {
        total: checksToRun.length,
        passed: 0,
        failed: 0,
        warnings: 0,
      },
    };

    logger.debug('Running health checks', { checks: checksToRun });

    for (const checkName of checksToRun) {
      try {
        const checkResult = await this.checks.get(checkName)();
        results.checks[checkName] = checkResult;

        if (checkResult.status === 'fail') {
          results.summary.failed++;
          results.status = 'unhealthy';
        } else if (checkResult.status === 'warn') {
          results.summary.warnings++;
          if (results.status === 'healthy') {
            results.status = 'warning';
          }
        } else {
          results.summary.passed++;
        }
      } catch (error) {
        logger.error('Health check failed', { check: checkName, error: error.message });
        results.checks[checkName] = {
          status: 'fail',
          message: error.message,
          timestamp: new Date().toISOString(),
        };
        results.summary.failed++;
        results.status = 'unhealthy';
      }
    }

    logger.info('Health checks completed', {
      status: results.status,
      passed: results.summary.passed,
      failed: results.summary.failed,
      warnings: results.summary.warnings,
    });

    return results;
  }

  /**
   * Check database connectivity and performance
   * @returns {Promise<Object>} - Database check result
   */
  async checkDatabase() {
    const startTime = Date.now();

    try {
      // Test basic connectivity
      const connectionTest = await this.testDatabaseConnection();
      if (!connectionTest.success) {
        return {
          status: 'fail',
          message: 'Database connection failed',
          details: connectionTest.error,
          responseTime: Date.now() - startTime,
          timestamp: new Date().toISOString(),
        };
      }

      // Test query performance
      const queryTest = await this.testDatabaseQuery();
      const responseTime = Date.now() - startTime;

      // Check response time thresholds
      let status = 'pass';
      let message = 'Database is healthy';

      if (responseTime > 5000) {
        // 5 seconds
        status = 'fail';
        message = 'Database response time is too slow';
      } else if (responseTime > 1000) {
        // 1 second
        status = 'warn';
        message = 'Database response time is slow';
      }

      return {
        status,
        message,
        details: {
          connection: 'OK',
          queryTest: queryTest.success ? 'OK' : 'FAILED',
          responseTime: `${responseTime}ms`,
        },
        responseTime,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'fail',
        message: 'Database check failed',
        details: error.message,
        responseTime: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Test database connection
   * @returns {Promise<Object>} - Connection test result
   */
  async testDatabaseConnection() {
    return new Promise((resolve) => {
      pool.getConnection((error, connection) => {
        if (error) {
          resolve({ success: false, error: error.message });
        } else {
          connection.release();
          resolve({ success: true });
        }
      });
    });
  }

  /**
   * Test database query execution
   * @returns {Promise<Object>} - Query test result
   */
  async testDatabaseQuery() {
    return new Promise((resolve, reject) => {
      pool.execute('SELECT 1 as test', [], (error, results) => {
        if (error) {
          resolve({ success: false, error: error.message });
        } else {
          resolve({ success: true, results });
        }
      });
    });
  }

  /**
   * Check filesystem health
   * @returns {Promise<Object>} - Filesystem check result
   */
  async checkFilesystem() {
    try {
      const checks = [];

      // Check uploads directory
      const uploadsDir = path.join(process.cwd(), 'uploads');
      if (fs.existsSync(uploadsDir)) {
        const uploadsStats = fs.statSync(uploadsDir);
        checks.push({
          path: uploadsDir,
          writable: this.isWritable(uploadsDir),
          freeSpace: this.getFreeSpace(uploadsDir),
        });
      }

      // Check logs directory if it exists
      const logsDir = path.join(process.cwd(), 'logs');
      if (fs.existsSync(logsDir)) {
        checks.push({
          path: logsDir,
          writable: this.isWritable(logsDir),
          freeSpace: this.getFreeSpace(logsDir),
        });
      }

      // Check main application directory
      const appDir = process.cwd();
      checks.push({
        path: appDir,
        writable: this.isWritable(appDir),
        freeSpace: this.getFreeSpace(appDir),
      });

      const hasIssues = checks.some((check) => !check.writable || check.freeSpace < 100 * 1024 * 1024); // 100MB

      return {
        status: hasIssues ? 'warn' : 'pass',
        message: hasIssues ? 'Filesystem issues detected' : 'Filesystem is healthy',
        details: { checks },
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'fail',
        message: 'Filesystem check failed',
        details: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Check if directory is writable
   * @param {string} dirPath - Directory path
   * @returns {boolean} - True if writable
   */
  isWritable(dirPath) {
    try {
      const testFile = path.join(dirPath, '.write_test');
      fs.writeFileSync(testFile, 'test');
      fs.unlinkSync(testFile);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get free space for directory
   * @param {string} dirPath - Directory path
   * @returns {number} - Free space in bytes
   */
  getFreeSpace(dirPath) {
    try {
      // Use df command to get disk usage
      // This is a simplified version - in production you might want more sophisticated checks
      return 1024 * 1024 * 1024; // Placeholder: 1GB
    } catch {
      return 0;
    }
  }

  /**
   * Check memory usage
   * @returns {Promise<Object>} - Memory check result
   */
  async checkMemory() {
    try {
      const memUsage = process.memoryUsage();
      const totalMem = os.totalmem();
      const freeMem = os.freemem();

      const usedPercent = ((totalMem - freeMem) / totalMem) * 100;
      const rssPercent = (memUsage.rss / totalMem) * 100;

      let status = 'pass';
      let message = 'Memory usage is normal';

      if (rssPercent > 80 || usedPercent > 90) {
        status = 'fail';
        message = 'High memory usage detected';
      } else if (rssPercent > 60 || usedPercent > 80) {
        status = 'warn';
        message = 'Elevated memory usage';
      }

      return {
        status,
        message,
        details: {
          process: {
            rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
            heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
            heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
            external: `${Math.round(memUsage.external / 1024 / 1024)}MB`,
          },
          system: {
            total: `${Math.round(totalMem / 1024 / 1024 / 1024)}GB`,
            free: `${Math.round(freeMem / 1024 / 1024 / 1024)}GB`,
            usedPercent: `${Math.round(usedPercent)}%`,
          },
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'fail',
        message: 'Memory check failed',
        details: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Check CPU usage
   * @returns {Promise<Object>} - CPU check result
   */
  async checkCPU() {
    try {
      const cpus = os.cpus();
      const loadAvg = os.loadavg();

      // Calculate CPU usage (simplified)
      const totalUsage =
        (cpus.reduce((acc, cpu) => {
          const total = Object.values(cpu.times).reduce((sum, time) => sum + time, 0);
          const idle = cpu.times.idle;
          return acc + (total - idle) / total;
        }, 0) /
          cpus.length) *
        100;

      let status = 'pass';
      let message = 'CPU usage is normal';

      if (totalUsage > 90) {
        status = 'fail';
        message = 'High CPU usage detected';
      } else if (totalUsage > 70) {
        status = 'warn';
        message = 'Elevated CPU usage';
      }

      return {
        status,
        message,
        details: {
          cores: cpus.length,
          usage: `${Math.round(totalUsage)}%`,
          loadAverage: loadAvg.map((load) => Math.round(load * 100) / 100),
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'fail',
        message: 'CPU check failed',
        details: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Check system uptime
   * @returns {Promise<Object>} - Uptime check result
   */
  async checkUptime() {
    try {
      const uptime = os.uptime();
      const processUptime = process.uptime();

      return {
        status: 'pass',
        message: 'Uptime check completed',
        details: {
          system: `${Math.round(uptime / 3600)} hours`,
          process: `${Math.round(processUptime / 3600)} hours`,
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'fail',
        message: 'Uptime check failed',
        details: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Add external service health check
   * @param {string} name - Service name
   * @param {string} url - Service URL
   * @param {Object} options - Check options
   */
  addExternalServiceCheck(name, url, options = {}) {
    this.registerCheck(`external_${name}`, async () => {
      const startTime = Date.now();

      try {
        const https = require('node:https');
        const http = require('node:http');

        const protocol = url.startsWith('https') ? https : http;

        return new Promise((resolve) => {
          const req = protocol.request(url, { method: 'GET', timeout: options.timeout || 5000 }, (res) => {
            const responseTime = Date.now() - startTime;

            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve({
                status: responseTime > 2000 ? 'warn' : 'pass',
                message: `External service ${name} is healthy`,
                details: {
                  url,
                  statusCode: res.statusCode,
                  responseTime: `${responseTime}ms`,
                },
                responseTime,
                timestamp: new Date().toISOString(),
              });
            } else {
              resolve({
                status: 'fail',
                message: `External service ${name} returned error status`,
                details: {
                  url,
                  statusCode: res.statusCode,
                  responseTime: `${responseTime}ms`,
                },
                responseTime,
                timestamp: new Date().toISOString(),
              });
            }
          });

          req.on('error', (error) => {
            resolve({
              status: 'fail',
              message: `External service ${name} is unreachable`,
              details: {
                url,
                error: error.message,
                responseTime: `${Date.now() - startTime}ms`,
              },
              timestamp: new Date().toISOString(),
            });
          });

          req.on('timeout', () => {
            req.destroy();
            resolve({
              status: 'fail',
              message: `External service ${name} timed out`,
              details: {
                url,
                timeout: options.timeout || 5000,
                responseTime: `${Date.now() - startTime}ms`,
              },
              timestamp: new Date().toISOString(),
            });
          });

          req.end();
        });
      } catch (error) {
        return {
          status: 'fail',
          message: `External service ${name} check failed`,
          details: error.message,
          responseTime: Date.now() - startTime,
          timestamp: new Date().toISOString(),
        };
      }
    });
  }
}

module.exports = new HealthCheckUtil();
