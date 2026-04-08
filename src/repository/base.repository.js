const DB = require('@/utils/dbClass.util');

const { logger } = require('@/logger');

/**
 * Base Repository Class
 * Provides generic CRUD operations and common repository functionality
 */
class BaseRepository {
  constructor(tableName, primaryKey = 'ID', options = {}) {
    this.tableName = tableName;
    this.primaryKey = primaryKey;
    this.defaultLimit = options.defaultLimit || 1000;
    this.defaultOrderBy = options.defaultOrderBy || `${primaryKey} DESC`;
    this.softDelete = options.softDelete || false;
    this.timestamps = options.timestamps || false;
  }

  /**
   * Build select fields for queries
   * @param {Array} fields - Specific fields to select
   * @returns {string} - SELECT clause
   */
  buildSelectFields(fields = null) {
    if (!fields || fields.length === 0) {
      return '*';
    }
    return fields.join(', ');
  }

  /**
   * Build where clause with parameters
   * @param {Object} conditions - Where conditions
   * @returns {Object} - { whereStr, params }
   */
  buildWhereClause(conditions = {}) {
    const whereParts = [];
    const params = [];

    Object.entries(conditions).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          // Handle IN clause
          const placeholders = value.map(() => '?').join(', ');
          whereParts.push(`${key} IN (${placeholders})`);
          params.push(...value);
        } else if (typeof value === 'object' && value.operator) {
          // Handle custom operators
          whereParts.push(`${key} ${value.operator} ?`);
          params.push(value.value);
        } else {
          // Default equality
          whereParts.push(`${key} = ?`);
          params.push(value);
        }
      }
    });

    const whereStr = whereParts.length > 0 ? whereParts.join(' AND ') : '1=1';
    return { whereStr, params };
  }

  /**
   * Execute query with error handling
   * @param {string} sql - SQL query
   * @param {Array} params - Query parameters
   * @returns {Promise} - Query result
   */
  async executeQuery(sql, params = []) {
    try {
      return await DB.executeQuery(sql, params);
    } catch (error) {
      logger.error('Repository query failed', {
        table: this.tableName,
        sql,
        params,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Find records with flexible conditions
   * @param {Object} options - Query options
   * @param {Array} options.select - Fields to select
   * @param {Object} options.where - Where conditions
   * @param {string} options.orderBy - Order by clause
   * @param {number} options.limit - Limit
   * @param {number} options.offset - Offset
   * @returns {Promise<Array>} - Query results
   */
  async find(options = {}) {
    const { select = null, where = {}, orderBy = this.defaultOrderBy, limit = null, offset = 0 } = options;

    const selectFields = this.buildSelectFields(select);
    const { whereStr, params } = this.buildWhereClause(where);

    const query = {
      select: selectFields,
      from: this.tableName,
      where: whereStr,
      orderBy,
      ...(limit && { limit: `${offset}, ${limit}` }),
    };

    return await DB.get(query, params);
  }

  /**
   * Find single record
   * @param {Object} conditions - Where conditions
   * @param {Array} select - Fields to select
   * @returns {Promise<Object|null>} - Single record or null
   */
  async findOne(conditions, select = null) {
    const results = await this.find({
      select,
      where: conditions,
      limit: 1,
    });

    return results && results.length > 0 ? results[0] : null;
  }

  /**
   * Find by primary key
   * @param {any} id - Primary key value
   * @param {Array} select - Fields to select
   * @returns {Promise<Object|null>} - Record or null
   */
  async findById(id, select = null) {
    return await this.findOne({ [this.primaryKey]: id }, select);
  }

  /**
   * Count records
   * @param {Object} conditions - Where conditions
   * @returns {Promise<number>} - Count
   */
  async count(conditions = {}) {
    const { whereStr, params } = this.buildWhereClause(conditions);

    const result = await DB.find(
      {
        select: 'COUNT(*) as count',
        from: this.tableName,
        where: whereStr,
      },
      params
    );

    return result?.count || 0;
  }

  /**
   * Check if record exists
   * @param {Object} conditions - Where conditions
   * @returns {Promise<boolean>} - True if exists
   */
  async exists(conditions) {
    const count = await this.count(conditions);
    return count > 0;
  }

  /**
   * Create new record
   * @param {Object} data - Data to insert
   * @returns {Promise<Object>} - Insert result
   */
  async create(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid data provided for creation');
    }

    // Add timestamps if enabled
    if (this.timestamps) {
      const now = Math.floor(Date.now() / 1000);
      if (this.timestamps.createdAt && !data.createdAt) {
        data.createdAt = now;
      }
      if (this.timestamps.updatedAt && !data.updatedAt) {
        data.updatedAt = now;
      }
    }

    const fields = Object.keys(data);
    const values = Object.values(data);
    const placeholders = fields.map(() => '?').join(', ');

    const sql = `INSERT INTO ${this.tableName} (${fields.join(', ')}) VALUES (${placeholders})`;

    const result = await this.executeQuery(sql, values);

    if (result.insertId) {
      // Return the created record
      return await this.findById(result.insertId);
    }

    return result;
  }

  /**
   * Update records
   * @param {Object} conditions - Where conditions
   * @param {Object} data - Data to update
   * @returns {Promise<Object>} - Update result
   */
  async update(conditions, data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid data provided for update');
    }

    const { whereStr, whereParams } = this.buildWhereClause(conditions);

    if (whereStr === '1=1') {
      throw new Error('Update conditions are required to prevent accidental mass updates');
    }

    // Add timestamps if enabled
    if (this.timestamps && this.timestamps.updatedAt) {
      data.updatedAt = Math.floor(Date.now() / 1000);
    }

    const setParts = Object.keys(data).map((key) => `${key} = ?`);
    const setValues = Object.values(data);

    const sql = `UPDATE ${this.tableName} SET ${setParts.join(', ')} WHERE ${whereStr}`;

    return await this.executeQuery(sql, [...setValues, ...whereParams]);
  }

  /**
   * Update by primary key
   * @param {any} id - Primary key value
   * @param {Object} data - Data to update
   * @returns {Promise<Object>} - Update result
   */
  async updateById(id, data) {
    return await this.update({ [this.primaryKey]: id }, data);
  }

  /**
   * Delete records
   * @param {Object} conditions - Where conditions
   * @returns {Promise<Object>} - Delete result
   */
  async delete(conditions) {
    const { whereStr, params } = this.buildWhereClause(conditions);

    if (whereStr === '1=1') {
      throw new Error('Delete conditions are required to prevent accidental mass deletion');
    }

    if (this.softDelete) {
      // Soft delete
      const softDeleteField = this.softDelete.field || 'deletedAt';
      const data = { [softDeleteField]: Math.floor(Date.now() / 1000) };
      return await this.update(conditions, data);
    } else {
      // Hard delete
      const sql = `DELETE FROM ${this.tableName} WHERE ${whereStr}`;
      return await this.executeQuery(sql, params);
    }
  }

  /**
   * Delete by primary key
   * @param {any} id - Primary key value
   * @returns {Promise<Object>} - Delete result
   */
  async deleteById(id) {
    return await this.delete({ [this.primaryKey]: id });
  }

  /**
   * Paginated find
   * @param {Object} options - Query options
   * @param {number} options.page - Page number (1-based)
   * @param {number} options.limit - Records per page
   * @param {Object} options.where - Where conditions
   * @param {string} options.orderBy - Order by clause
   * @param {Array} options.select - Fields to select
   * @returns {Promise<Object>} - Paginated results
   */
  async findPaginated(options = {}) {
    const { page = 1, limit = 20, where = {}, orderBy = this.defaultOrderBy, select = null } = options;

    const offset = (page - 1) * limit;

    const [data, total] = await Promise.all([this.find({ select, where, orderBy, limit, offset }), this.count(where)]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  /**
   * Transaction wrapper
   * @param {Function} callback - Function to execute in transaction
   * @returns {Promise} - Transaction result
   */
  async transaction(callback) {
    return await DB.transaction(async (tx) => {
      // Create transaction-aware repository methods
      const txRepo = Object.create(this);
      txRepo.executeQuery = (sql, params) => tx.query(sql, params);

      return await callback(txRepo);
    });
  }

  /**
   * Bulk insert
   * @param {Array} records - Array of records to insert
   * @returns {Promise<Array>} - Insert results
   */
  async bulkInsert(records) {
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('Records array is required for bulk insert');
    }

    const results = [];
    for (const record of records) {
      const result = await this.create(record);
      results.push(result);
    }

    return results;
  }

  /**
   * Bulk update
   * @param {Array} updates - Array of { conditions, data } objects
   * @returns {Promise<Array>} - Update results
   */
  async bulkUpdate(updates) {
    if (!Array.isArray(updates) || updates.length === 0) {
      throw new Error('Updates array is required for bulk update');
    }

    const results = [];
    for (const update of updates) {
      const result = await this.update(update.conditions, update.data);
      results.push(result);
    }

    return results;
  }
}

module.exports = BaseRepository;
