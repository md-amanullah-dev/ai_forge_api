const { exec } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const util = require('node:util');
const zlib = require('node:zlib');

const execAsync = util.promisify(exec);

const ENV = require('@/config/env');

const { logger } = require('@/logger');

/**
 * Database Backup Utility
 * Provides automated backup and restore functionality for MySQL databases
 */
class BackupUtil {
  constructor() {
    this.backupDir = path.join(process.cwd(), 'backups');
    this.ensureBackupDir();
  }

  /**
   * Ensure backup directory exists
   */
  ensureBackupDir() {
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
  }

  /**
   * Get mysqldump command path based on platform
   * @returns {string} - mysqldump command
   */
  getMysqldumpCommand() {
    if (process.platform === 'win32') {
      // Common Windows MySQL installation paths
      const possiblePaths = [
        'C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe',
        'C:\\Program Files (x86)\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe',
        'C:\\Program Files\\MySQL\\MySQL Server 5.7\\bin\\mysqldump.exe',
        'C:\\Program Files (x86)\\MySQL\\MySQL Server 5.7\\bin\\mysqldump.exe',
        // WAMP paths
        'C:\\wamp64\\bin\\mysql\\mysql9.1.0\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.30\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.31\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.32\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.33\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.34\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.35\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.36\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.37\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.38\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.39\\bin\\mysqldump.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.40\\bin\\mysqldump.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.36\\bin\\mysqldump.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.37\\bin\\mysqldump.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.38\\bin\\mysqldump.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.39\\bin\\mysqldump.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.40\\bin\\mysqldump.exe',
      ];

      for (const mysqlPath of possiblePaths) {
        if (fs.existsSync(mysqlPath)) {
          return `"${mysqlPath}"`;
        }
      }

      // Fallback to PATH
      return 'mysqldump';
    } else {
      return 'mysqldump';
    }
  }

  /**
   * Get mysql command path based on platform
   * @returns {string} - mysql command
   */
  getMysqlCommand() {
    if (process.platform === 'win32') {
      // Common Windows MySQL installation paths
      const possiblePaths = [
        'C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysql.exe',
        'C:\\Program Files (x86)\\MySQL\\MySQL Server 8.0\\bin\\mysql.exe',
        'C:\\Program Files\\MySQL\\MySQL Server 5.7\\bin\\mysql.exe',
        'C:\\Program Files (x86)\\MySQL\\MySQL Server 5.7\\bin\\mysql.exe',
        // WAMP paths
        'C:\\wamp64\\bin\\mysql\\mysql9.1.0\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.30\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.31\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.32\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.33\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.34\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.35\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.36\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.37\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.38\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.39\\bin\\mysql.exe',
        'C:\\wamp64\\bin\\mysql\\mysql8.0.40\\bin\\mysql.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.36\\bin\\mysql.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.37\\bin\\mysql.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.38\\bin\\mysql.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.39\\bin\\mysql.exe',
        'C:\\wamp\\bin\\mysql\\mysql5.7.40\\bin\\mysql.exe',
      ];

      for (const mysqlPath of possiblePaths) {
        if (fs.existsSync(mysqlPath)) {
          return `"${mysqlPath}"`;
        }
      }

      // Fallback to PATH
      return 'mysql';
    } else {
      return 'mysql';
    }
  }

  /**
   * Generate backup filename with timestamp
   * @param {string} prefix - Optional prefix for filename
   * @returns {string} - Generated filename
   */
  generateBackupFilename(prefix = 'backup') {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    return `${prefix}_${timestamp}.sql`;
  }

  /**
   * Create database backup
   * @param {Object} options - Backup options
   * @param {string} options.filename - Custom filename (optional)
   * @param {string[]} options.tables - Specific tables to backup (optional)
   * @param {boolean} options.compress - Whether to compress the backup
   * @param {string} options.prefix - Filename prefix
   * @returns {Promise<Object>} - Backup result
   */
  async createBackup(options = {}) {
    try {
      const { filename = this.generateBackupFilename(options.prefix), tables = [], compress = false } = options;

      const backupPath = path.join(this.backupDir, filename);

      // Get mysqldump command
      const dumpCmd = this.getMysqldumpCommand();

      // Verify mysqldump is available
      try {
        await execAsync(`${dumpCmd} --version`);
      } catch (error) {
        throw new Error(
          'mysqldump not found. Please install MySQL client tools (e.g., MySQL Server or MySQL Workbench) and ensure mysqldump is in your system PATH.'
        );
      }

      // Build mysqldump command
      let command = `${dumpCmd} -h ${ENV.DATABASE.HOST} -u ${ENV.DATABASE.USER} --password=${ENV.DATABASE.PASSWORD} ${ENV.DATABASE.DATABASE}`;

      // Add specific tables if provided
      if (tables.length > 0) {
        command += ` ${tables.join(' ')}`;
      }

      // Add options for consistent backups
      command += ' --single-transaction --routines --triggers';

      // Output to file
      command += ` > "${backupPath}"`;

      logger.info('Starting database backup', { filename, tables: tables.length, compress });

      logger.info('Executing mysqldump command', { command });
      await execAsync(command);

      // Compress if requested
      let finalPath = backupPath;
      if (compress) {
        finalPath = await this.compressBackup(backupPath);
        // Remove uncompressed file
        fs.unlinkSync(backupPath);
      }

      const stats = fs.statSync(finalPath);
      logger.info('Database backup completed', {
        filename: path.basename(finalPath),
        size: stats.size,
        path: finalPath,
      });

      return {
        success: true,
        filename: path.basename(finalPath),
        path: finalPath,
        size: stats.size,
        createdAt: new Date(),
      };
    } catch (error) {
      logger.error('Database backup failed', { error: error.message });
      throw new Error(`Backup failed: ${error.message}`);
    }
  }

  /**
   * Compress backup file using gzip
   * @param {string} filePath - Path to backup file
   * @returns {Promise<string>} - Path to compressed file
   */
  async compressBackup(filePath) {
    try {
      const compressedPath = `${filePath}.gz`;
      const input = fs.createReadStream(filePath);
      const output = fs.createWriteStream(compressedPath);
      const gzip = zlib.createGzip();

      input.pipe(gzip).pipe(output);

      return new Promise((resolve, reject) => {
        output.on('finish', () => resolve(compressedPath));
        output.on('error', reject);
      });
    } catch (error) {
      logger.warn('Compression failed, returning uncompressed file', { error: error.message });
      return filePath;
    }
  }

  /**
   * Restore database from backup
   * @param {string} backupPath - Path to backup file
   * @param {Object} options - Restore options
   * @param {boolean} options.dropExisting - Whether to drop existing tables
   * @returns {Promise<Object>} - Restore result
   */
  async restoreBackup(backupPath, options = {}) {
    try {
      const { dropExisting = false } = options;

      if (!fs.existsSync(backupPath)) {
        throw new Error(`Backup file not found: ${backupPath}`);
      }

      logger.info('Starting database restore', { backupPath, dropExisting });

      // Build mysql command
      let command = `${this.getMysqlCommand()} -h ${ENV.DATABASE.HOST} -u ${ENV.DATABASE.USER} --password=${ENV.DATABASE.PASSWORD} ${ENV.DATABASE.DATABASE}`;

      // Handle compressed files
      if (backupPath.endsWith('.gz')) {
        command = `gunzip -c "${backupPath}" | ${command}`;
      } else {
        command += ` < "${backupPath}"`;
      }

      await execAsync(command);

      logger.info('Database restore completed', { backupPath });

      return {
        success: true,
        restoredFrom: backupPath,
        restoredAt: new Date(),
      };
    } catch (error) {
      logger.error('Database restore failed', { error: error.message, backupPath });
      throw new Error(`Restore failed: ${error.message}`);
    }
  }

  /**
   * List available backups
   * @returns {Array} - List of backup files with metadata
   */
  listBackups() {
    try {
      const files = fs
        .readdirSync(this.backupDir)
        .filter((file) => file.endsWith('.sql') || file.endsWith('.sql.gz'))
        .map((file) => {
          const filePath = path.join(this.backupDir, file);
          const stats = fs.statSync(filePath);
          return {
            filename: file,
            path: filePath,
            size: stats.size,
            createdAt: stats.birthtime,
            modifiedAt: stats.mtime,
            compressed: file.endsWith('.gz'),
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt);

      return files;
    } catch (error) {
      logger.error('Failed to list backups', { error: error.message });
      return [];
    }
  }

  /**
   * Delete old backups
   * @param {number} keepDays - Number of days to keep backups
   * @returns {Array} - List of deleted files
   */
  cleanupOldBackups(keepDays = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - keepDays);

      const backups = this.listBackups();
      const toDelete = backups.filter((backup) => backup.createdAt < cutoffDate);

      const deleted = [];
      toDelete.forEach((backup) => {
        try {
          fs.unlinkSync(backup.path);
          deleted.push(backup.filename);
        } catch (error) {
          logger.warn('Failed to delete backup file', { filename: backup.filename, error: error.message });
        }
      });

      if (deleted.length > 0) {
        logger.info('Cleaned up old backups', { deletedCount: deleted.length, deleted });
      }

      return deleted;
    } catch (error) {
      logger.error('Backup cleanup failed', { error: error.message });
      return [];
    }
  }

  /**
   * Schedule automated backups
   * @param {Object} schedule - Schedule configuration
   * @param {string} schedule.cron - Cron expression (e.g., '0 2 * * *' for daily at 2 AM)
   * @param {Object} schedule.options - Backup options
   */
  scheduleBackup(schedule) {
    // Note: This would require a scheduler like node-cron
    // For now, just log the configuration
    logger.info('Backup scheduling configured', { schedule });
    // Implementation would depend on chosen scheduling library
  }
}

module.exports = BackupUtil;
