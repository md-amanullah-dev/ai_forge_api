const fs = require('node:fs');
const path = require('node:path');

const pool = require('@/config/db');

const { logger } = require('@/logger');

/**
 * Database Migration Utility
 * Manages database schema migrations with versioning and rollback support
 */
class MigrationUtil {
  constructor() {
    this.migrationsDir = path.join(process.cwd(), 'migrations');
    this.migrationsTable = 'schema_migrations';
    this.ensureMigrationsDir();
    this.ensureMigrationsTable();
  }

  /**
   * Ensure migrations directory exists
   */
  ensureMigrationsDir() {
    if (!fs.existsSync(this.migrationsDir)) {
      fs.mkdirSync(this.migrationsDir, { recursive: true });
    }
  }

  /**
   * Ensure migrations tracking table exists
   */
  async ensureMigrationsTable() {
    try {
      const createTableQuery = `
        CREATE TABLE IF NOT EXISTS ${this.migrationsTable} (
          id INT AUTO_INCREMENT PRIMARY KEY,
          migration_name VARCHAR(191) NOT NULL UNIQUE,
          executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          checksum VARCHAR(64) NOT NULL,
          status ENUM('success', 'failed') DEFAULT 'success'
        )
      `;

      await this.executeQuery(createTableQuery);
      logger.debug('Migrations table ensured');
    } catch (error) {
      logger.error('Failed to create migrations table', { error: error.message });
    }
  }

  /**
   * Generate migration filename
   * @param {string} name - Migration name
   * @returns {string} - Generated filename
   */
  generateMigrationFilename(name) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '').slice(0, -5);
    const sanitizedName = name.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
    return `${timestamp}_${sanitizedName}.js`;
  }

  /**
   * Create a new migration file
   * @param {string} name - Migration name
   * @param {string} description - Migration description
   * @returns {string} - Path to created migration file
   */
  createMigration(name, description = '') {
    const filename = this.generateMigrationFilename(name);
    const filePath = path.join(this.migrationsDir, filename);

    const template = `'use strict';

/**
 * Migration: ${name}
 * ${description}
 */

module.exports = {
  /**
   * Run the migration
   * @param {Function} query - Query execution function
   */
  async up(query) {
    // Add your migration SQL here
    // Example:
    // await query(\`CREATE TABLE example (id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255))\`);

    throw new Error('Migration up() method not implemented');
  },

  /**
   * Rollback the migration
   * @param {Function} query - Query execution function
   */
  async down(query) {
    // Add your rollback SQL here
    // Example:
    // await query('DROP TABLE example');

    throw new Error('Migration down() method not implemented');
  }
};
`;

    fs.writeFileSync(filePath, template);
    logger.info('Migration file created', { name, filename, path: filePath });

    return filePath;
  }

  /**
   * Get list of migration files
   * @returns {Array} - List of migration files
   */
  getMigrationFiles() {
    try {
      return fs
        .readdirSync(this.migrationsDir)
        .filter((file) => file.endsWith('.js'))
        .sort();
    } catch (error) {
      logger.error('Failed to read migrations directory', { error: error.message });
      return [];
    }
  }

  /**
   * Get executed migrations from database
   * @returns {Promise<Array>} - List of executed migrations
   */
  async getExecutedMigrations() {
    try {
      const result = await this.executeQuery(`SELECT migration_name, checksum FROM ${this.migrationsTable} ORDER BY id`);
      return result.map((row) => ({
        name: row.migration_name,
        checksum: row.checksum,
      }));
    } catch (error) {
      logger.error('Failed to get executed migrations', { error: error.message });
      return [];
    }
  }

  /**
   * Calculate file checksum
   * @param {string} filePath - Path to migration file
   * @returns {string} - MD5 checksum
   */
  calculateChecksum(filePath) {
    const crypto = require('crypto');
    const content = fs.readFileSync(filePath, 'utf8');
    return crypto.createHash('md5').update(content).digest('hex');
  }

  /**
   * Check if migration file has been modified
   * @param {string} filename - Migration filename
   * @param {string} currentChecksum - Current checksum
   * @returns {boolean} - True if modified
   */
  async isMigrationModified(filename, currentChecksum) {
    const executed = await this.getExecutedMigrations();
    const executedMigration = executed.find((m) => m.name === filename);

    if (!executedMigration) return false;

    return executedMigration.checksum !== currentChecksum;
  }

  /**
   * Run pending migrations
   * @param {Object} options - Migration options
   * @param {boolean} options.dryRun - If true, only show what would be executed
   * @returns {Promise<Object>} - Migration results
   */
  async migrate(options = {}) {
    const { dryRun = false } = options;

    try {
      const files = this.getMigrationFiles();
      const executed = await this.getExecutedMigrations();
      const executedNames = executed.map((m) => m.name);

      const pending = files.filter((file) => !executedNames.includes(file));

      if (pending.length === 0) {
        logger.info('No pending migrations');
        return { migrated: [], status: 'no_pending' };
      }

      logger.info('Running migrations', { count: pending.length, dryRun });

      const migrated = [];
      const errors = [];

      for (const filename of pending) {
        try {
          const filePath = path.join(this.migrationsDir, filename);
          const checksum = this.calculateChecksum(filePath);

          // Check if migration was modified
          if (await this.isMigrationModified(filename, checksum)) {
            throw new Error(`Migration ${filename} has been modified after execution`);
          }

          const migration = require(filePath);

          if (dryRun) {
            logger.info('Would execute migration', { filename });
            migrated.push({ name: filename, status: 'dry_run' });
            continue;
          }

          // Execute migration
          await migration.up(this.executeQuery.bind(this));

          // Record migration execution
          await this.recordMigration(filename, checksum);

          migrated.push({ name: filename, status: 'success' });
          logger.info('Migration executed successfully', { filename });
        } catch (error) {
          logger.error('Migration failed', { filename, error: error.message });

          if (!dryRun) {
            // Mark as failed in database
            await this.recordMigration(filename, '', 'failed');
          }

          errors.push({ name: filename, error: error.message });

          // Stop on first error
          break;
        }
      }

      return {
        migrated,
        errors,
        status: errors.length > 0 ? 'partial' : 'success',
      };
    } catch (error) {
      logger.error('Migration process failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Rollback last migration
   * @param {Object} options - Rollback options
   * @param {boolean} options.dryRun - If true, only show what would be executed
   * @returns {Promise<Object>} - Rollback results
   */
  async rollback(options = {}) {
    const { dryRun = false } = options;

    try {
      const executed = await this.getExecutedMigrations();

      if (executed.length === 0) {
        logger.info('No migrations to rollback');
        return { rolledBack: [], status: 'no_migrations' };
      }

      const lastMigration = executed[executed.length - 1];
      const filename = lastMigration.name;
      const filePath = path.join(this.migrationsDir, filename);

      if (!fs.existsSync(filePath)) {
        throw new Error(`Migration file ${filename} not found`);
      }

      logger.info('Rolling back migration', { filename, dryRun });

      const migration = require(filePath);

      if (dryRun) {
        logger.info('Would rollback migration', { filename });
        return { rolledBack: [{ name: filename, status: 'dry_run' }], status: 'dry_run' };
      }

      // Execute rollback
      await migration.down(this.executeQuery.bind(this));

      // Remove from migrations table
      await this.executeQuery(`DELETE FROM ${this.migrationsTable} WHERE migration_name = ?`, [filename]);

      logger.info('Migration rolled back successfully', { filename });

      return {
        rolledBack: [{ name: filename, status: 'success' }],
        status: 'success',
      };
    } catch (error) {
      logger.error('Rollback failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Record migration execution in database
   * @param {string} name - Migration name
   * @param {string} checksum - File checksum
   * @param {string} status - Execution status
   */
  async recordMigration(name, checksum, status = 'success') {
    await this.executeQuery(`INSERT INTO ${this.migrationsTable} (migration_name, checksum, status) VALUES (?, ?, ?)`, [
      name,
      checksum,
      status,
    ]);
  }

  /**
   * Get migration status
   * @returns {Promise<Object>} - Migration status information
   */
  async status() {
    try {
      const files = this.getMigrationFiles();
      const executed = await this.getExecutedMigrations();
      const executedNames = executed.map((m) => m.name);

      const pending = files.filter((file) => !executedNames.includes(file));
      const completed = files.filter((file) => executedNames.includes(file));

      return {
        total: files.length,
        pending: pending.length,
        completed: completed.length,
        pendingMigrations: pending,
        completedMigrations: completed,
      };
    } catch (error) {
      logger.error('Failed to get migration status', { error: error.message });
      throw error;
    }
  }

  /**
   * Execute SQL query
   * @param {string} sql - SQL query
   * @param {Array} params - Query parameters
   * @returns {Promise} - Query result
   */
  executeQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
      pool.execute(sql, params, (error, results) => {
        if (error) {
          reject(error);
        } else {
          resolve(results);
        }
      });
    });
  }
}

module.exports = MigrationUtil;
