const moment = require('moment');

const pool = require('@/config/db');
const ENV = require('@/config/env');

const Validation = require('@/helpers/validation.helper');

const { logger, LogLevel } = require('@/logger');

const { pagination } = require('./pagination.util');

/**
 * @class DB
 * @description Database query builder class
 */
class DB {
  constructor(tableName, key = '') {
    this.tableName = tableName;
    this._enableSqlPrinting = false;
    this.sqlObj = {
      select: '*',
      from: tableName,
      where: '1',
      groupBy: '',
      having: '',
      orderBy: '',
      limit: '',
      key,
    };
    this.with = [];
  }

  static sqlObj = {
    select: '*',
    from: '',
    where: '1',
    groupBy: '',
    having: '',
    orderBy: '',
    limit: '',
    key: '',
  };

  static sign() {
    let key = !this.key ? this.tableName + '.ID' : this.key;
    return {
      select: '*',
      from: this.tableName,
      where: '1',
      groupBy: '',
      having: '',
      orderBy: '',
      limit: '',
      key,
    };
  }

  static rules = {};
  static validate = Validation.validate;

  // Helper method to check if SQL printing should be allowed
  // Note: This is a helper function, not a method to be called directly
  static shouldPrint(enablePrinting = false) {
    // In production mode, only print SQL if explicitly enabled via environment variable
    if (ENV.NODE_ENV === 'production') {
      return enablePrinting && ENV.SQL_PRINT.ENABLED;
    }
    // In development and other environments, respect the enablePrinting parameter
    return enablePrinting;
  }

  static table(str) {
    this.tableName = str;
    return this;
  }
  static from(str) {
    this.sqlObj.from = str;
    return this;
  }
  static select(str) {
    this.sqlObj.select = str;
    return this;
  }
  static join(str) {
    let strArr = str.split('|');
    this.sqlObj.from += ` JOIN ${strArr[0]} ON ${strArr[1]} `;
    return this;
  }
  static leftJoin(str) {
    let strArr = str.split('|');
    this.sqlObj.from += ` LEFT JOIN ${strArr[0]} ON ${strArr[1]} `;
    return this;
  }
  static rightJoin(str) {
    let strArr = str.split('|');
    this.sqlObj.from += ` RIGHT JOIN ${strArr[0]} ON ${strArr[1]} `;
    return this;
  }
  static where(str) {
    this.sqlObj.where += ` AND ${str}`;
    return this;
  }
  static orWhere(str) {
    const processedStr = str.replace(/\s*\|\s*/g, ' OR ');
    this.sqlObj.where += ` AND (${processedStr})`;
    return this;
  }
  static having(str) {
    this.sqlObj.having = str;
    return this;
  }
  static groupBy(str) {
    this.sqlObj.groupBy = `  ${str} `;
    return this;
  }
  static orderBy(str) {
    this.sqlObj.orderBy = `  ${str} `;
    return this;
  }
  static limit(offset, records) {
    this.sqlObj.limit = `  ${offset}, ${records} `;
    this.sqlObj.offset = offset;
    this.sqlObj.records = records;
    return this;
  }
  static print() {
    this._enableSqlPrinting = true;
    return this;
  }

  static async get(queryObj, dataSet) {
    try {
      if (!queryObj || typeof queryObj == 'undefined') queryObj = this.sqlObj;
      let { select, from, where, groupBy, having, orderBy, limit, offset = 0, records = 5000 } = queryObj;
      if (!dataSet || typeof dataSet == 'undefined') dataSet = this.dataSet;

      let sql = '';
      sql = select && select != '' ? ` SELECT ${select} ` : ` SELECT * `;
      sql += ` FROM ${from}`;
      sql += where && where != '' ? ` WHERE ${where}` : ` WHERE 1 `;
      sql += groupBy && groupBy != '' ? ` GROUP BY ${groupBy} ` : ``;
      sql += having && having != '' ? ` HAVING ${having}` : ``;
      sql += orderBy && orderBy != '' ? ` ORDER BY ${orderBy} ` : ``;
      sql += limit != '' && records && records != '' ? ` LIMIT ${offset}, ${records}` : ``;
      return await this.executeQuery(sql, dataSet);
    } catch (err) {
      throw err;
    }
  }

  static async find(queryObj) {
    try {
      const results = await this.get(queryObj);
      if (results.error) return results;
      if (results.length > 0) {
        return results[0];
      } else {
        return {};
      }
    } catch (err) {
      throw err;
    }
  }

  static async findById(id) {
    let { select, from } = this.sqlObj;
    //if(!select || select.trim() == '') select = '*';
    const query = `SELECT ${select} FROM ${from} WHERE ID = ?`;
    const results = await this.executeQuery(query, [id]);
    return results[0];
  }

  static async create(data) {
    try {
      for (const key in data) {
        if (data[key] === undefined) {
          // return key; // Return the key with undefined value
          throw new Error(`The value of the key "${key}" is undefined.`);
        }
      }

      if (this.created_at && this.created_at === true) {
        data.created_at = Math.floor(new Date().getTime() / 1000);
      }
      if (this.created_by && this.created_by == true && ENV.USER_CONTEXT.USER_ID) {
        data.created_by = ENV.USER_CONTEXT.USER_ID ?? 0;
      }
      if (this.rules && Object.keys(this.rules).length > 0) {
        let errCheck = await this.validate(data, this.rules, this.tableName);
        if (errCheck && errCheck.error) return errCheck;
      }
      let query =
        'INSERT INTO ' +
        this.tableName +
        ' SET ' +
        Object.keys(data)
          .map((key) => `${key} = ?`)
          .join(', ');
      const results = await this.executeQuery(query, Object.values(data));
      return results;
    } catch (err) {
      logger.error('Error in create method', { error: err.message, stack: err.stack });
    }
  }

  static async update(param) {
    try {
      //let {from} = this.sqlObj;
      let dataObj = {};

      // If where conditions are set via query builder (not default '1'),
      // accept param as data directly
      if (this.sqlObj.where.trim() != '1') {
        dataObj = param;
      } else {
        // Legacy support: if no where conditions set via query builder,
        // expect param to have data property and where conditions
        if (typeof param === 'object' && param.data) {
          dataObj = param.data;
        } else {
          // If param is just data object without where conditions, return error
          return {
            error:
              'EMPTY_CONDITION: No WHERE conditions specified. Use .where() method to set conditions or provide where conditions in param object.',
          };
        }
      }

      for (const key in dataObj) {
        if (dataObj[key] === undefined) {
          // return key; // Return the key with undefined value
          throw new Error(`The value of the key "${key}" is undefined.`);
        }
      }

      if (this.updated_at && this.updated_at === true) {
        dataObj.updated_at = Math.floor(new Date().getTime() / 1000);
      }
      if (this.updated_by && this.updated_by == true && ENV.USER_CONTEXT.USER_ID) {
        dataObj.updated_by = ENV.USER_CONTEXT.USER_ID ?? 0;
      }
      if (this.rules && Object.keys(this.rules).length > 0) {
        let chkWhere = '';
        if (this.sqlObj.where.trim() != '1') {
          chkWhere = ` !(${this.sqlObj.where})`;
        } else {
          chkWhere = param.ID ? `!(ID = ${param.ID}) ` : `!(${param.where})`;
        }
        let errCheck = await this.validate(dataObj, this.rules, this.tableName, chkWhere, 'update');
        if (errCheck && errCheck.error) return errCheck;
      }
      let data = Object.values(dataObj);
      let updateSql =
        `UPDATE ${this.tableName} SET ` +
        Object.keys(dataObj)
          .map((key) => `${key} = ?`)
          .join(', ');
      if (this.sqlObj.where.trim() != '1') {
        updateSql += ` WHERE ${this.sqlObj.where}`;
      } else {
        let where = prepareWhere(param);
        if (where.whereStr == 'ERROR') {
          return { error: 'EMPTY_CONDITION' };
        } else {
          updateSql += where.whereStr;
          data.push(...where.data);
        }
      }

      const results = await this.executeQuery(updateSql, data);
      return results;
    } catch (err) {
      logger.error('Error in update method', { error: err.message, stack: err.stack });
    }
  }

  static async upsert(data) {
    try {
      // Validate that data is provided
      if (!data || typeof data !== 'object' || Object.keys(data).length === 0) {
        throw new Error('Data object is required for upsert operation');
      }

      // Check for undefined values
      for (const key in data) {
        if (data[key] === undefined) {
          // return key; // Return the key with undefined value
          throw new Error(`The value of the key "${key}" is undefined.`);
        }
      }

      // Add timestamps if enabled
      const now = Math.floor(new Date().getTime() / 1000);
      if (this.created_at && this.created_at === true) {
        data.created_at = now;
      }
      if (this.updated_at && this.updated_at === true) {
        data.updated_at = now;
      }
      if (this.created_by && this.created_by == true && ENV.USER_CONTEXT.userID) {
        data.created_by = ENV.USER_CONTEXT.userID ?? 0;
      }
      if (this.updated_by && this.updated_by == true && ENV.USER_CONTEXT.userID) {
        data.updated_by = ENV.USER_CONTEXT.userID ?? 0;
      }

      // Validate against rules if defined
      if (this.rules && Object.keys(this.rules).length > 0) {
        let errCheck = await this.validate(data, this.rules, this.tableName);
        if (errCheck && errCheck.error) return errCheck;
      }

      // Build the INSERT ... ON DUPLICATE KEY UPDATE query
      // NOTE: This requires a UNIQUE constraint on the table for the columns that define uniqueness
      const keys = Object.keys(data);
      const values = Object.values(data);

      // Build INSERT part
      const insertQuery = `INSERT INTO ${this.tableName} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`;

      // Build ON DUPLICATE KEY UPDATE part
      // Exclude primary key and created_at/created_by from update clause
      const updateKeys = keys.filter((key) => key !== 'ID' && key !== 'created_at' && key !== 'created_by');
      const updateClause = updateKeys.map((key) => `${key} = VALUES(${key})`).join(', ');

      const upsertQuery = `${insertQuery} ON DUPLICATE KEY UPDATE ${updateClause}`;

      const results = await this.executeQuery(upsertQuery, values);
      return results;
    } catch (err) {
      logger.error('Error in upsert method', { error: err.message, stack: err.stack });
    }
  }

  static async delete() {
    try {
      //let {from} = this.sqlObj;
      let deleteSql = `DELETE FROM ${this.tableName}  `;
      let data = [];

      deleteSql += ` WHERE ${this.sqlObj.where}`;
      const results = await this.executeQuery(deleteSql, data);
      return results;
    } catch (err) {
      logger.error('Error in delete method', { error: err.message, stack: err.stack });
    }
  }

  static async trash() {
    try {
      let dataObj = {};

      if (this.trashed_at && this.trashed_at === true) {
        dataObj.trashed_at = Math.floor(new Date().getTime() / 1000);
      }
      if (this.trashed_by && this.trashed_by === true && ENV.USER_CONTEXT.USER_ID) {
        dataObj.trashed_by = ENV.USER_CONTEXT.USER_ID ?? 0;
      }

      // If no trash fields are enabled, return error
      if (Object.keys(dataObj).length === 0) {
        return { error: 'No trash fields enabled for this model' };
      }

      let data = Object.values(dataObj);
      let trashSql =
        `UPDATE ${this.tableName} SET ` +
        Object.keys(dataObj)
          .map((key) => `${key} = ?`)
          .join(', ');

      if (this.sqlObj.where.trim() != '1') {
        trashSql += ` WHERE ${this.sqlObj.where}`;
      } else {
        return { error: 'EMPTY_CONDITION: Cannot trash without WHERE condition' };
      }

      const results = await this.executeQuery(trashSql, data);
      return results;
    } catch (err) {
      logger.error('Error in trash method', { error: err.message, stack: err.stack });
      return { error: err.message };
    }
  }

  static async count(column = 'ID', distinct = true) {
    try {
      // Store the original select value
      const originalSelect = this.sqlObj.select;

      // Change the select to count the specified column
      // Add DISTINCT if requested
      this.sqlObj.select = distinct ? `COUNT(DISTINCT ${column}) AS total` : `COUNT(${column}) AS total`;

      // Get the results using the existing query builder pattern
      // This will use the dataSet property if it has been set
      const results = await this.get(this.sqlObj, this.dataSet);

      // Restore the original select value for subsequent queries
      this.sqlObj.select = originalSelect;

      // Check for errors
      if (results.error) {
        return results;
      }

      // Return the count as a number
      return results.length > 0 ? parseInt(results[0].total) : 0;
    } catch (err) {
      logger.error('Error in count method', { error: err.message, stack: err.stack });
      return { error: err.message };
    }
  }

  static async paginate(page = 1, recPerPage = 50, queryObj, dataSet1 = '') {
    try {
      if (!queryObj || typeof queryObj == 'undefined') queryObj = this.sqlObj;
      let { select, from, where, groupBy, having, orderBy, key, dataSet = [] } = queryObj;
      if (!dataSet1 || typeof dataSet1 == 'undefined') dataSet1 = this.dataSet;

      // Use key from model or default to 'ID'
      let countKey = key || 'ID';

      let data = 'SELECT ' + select;
      let baseQuery = ' FROM ' + from;
      baseQuery += where && where != '' ? ' WHERE ' + where : ' WHERE 1 ';
      let groupBySql = groupBy && groupBy != '' ? ' GROUP BY ' + groupBy : '';
      let havingSql = having && having != '' ? ' HAVING ' + having : '';
      let orderBySql = orderBy && orderBy != '' ? ' ORDER BY ' + orderBy : '';

      let start = (page - 1) * recPerPage;

      let sql = `${data} ${baseQuery} ${groupBySql} ${havingSql} ${orderBySql}`;
      if (recPerPage > 0) sql += `  LIMIT ${start}, ${recPerPage}`;

      const results = await this.executeQuery(sql, dataSet1);
      const resp = { payload: results };
      if (!results.error) {
        let sqlTotRc = `SELECT COUNT(DISTINCT ` + countKey + `) as totalCols ${baseQuery} ${havingSql}`;
        const totset = await this.executeQuery(sqlTotRc, dataSet1, true); // Skip printing for count query
        let paginationInfo = {};
        if (!totset.error) {
          let totRecords = totset.length > 0 ? totset[0].totalCols : 0;
          paginationInfo = await pagination(recPerPage, page, totRecords);
        }
        resp.paginationInfo = paginationInfo;
      }
      return resp;
    } catch (err) {
      logger.error('Error in paginate method', { error: err.message, stack: err.stack });
    }
  }

  static executeQuery(query, params, skipPrint = false) {
    this.sqlObj.select = '*';
    this.sqlObj.from = this.tableName;
    this.sqlObj.where = ' 1 ';
    this.sqlObj.groupBy = '';
    this.sqlObj.orderBy = '';
    this.sqlObj.limit = '';
    return new Promise((resolve, reject) => {
      pool.execute(query, params, (error, results) => {
        if (this.shouldPrint(this._enableSqlPrinting) && !skipPrint) {
          logger.always(
            `Executed Query`,
            {
              query,
              params,
            },
            LogLevel.DEBUG
          );
        }
        if (error) {
          resolve({ error });
        } else {
          // If it's a bulk insert, build array of inserted IDs
          if (results && results.insertId && results.affectedRows > 1) {
            const ids = Array.from({ length: results.affectedRows }, (_, i) => results.insertId + i);
            resolve({ ...results, insertedIds: ids });
          } else {
            resolve(results);
          }
        }
      });
    });
  }

  // Search with multiple combinations functionality
  static applySearchFilter(sqlObj, searchTerm, columns = [], compositeColumnGroups = [], useLikeSearch = true) {
    // Convert non-string values to string
    const normalizedTerm = String(searchTerm).trim().replace(/"/g, '');

    if (normalizedTerm) {
      let searchConditions = [];

      // Normal column searches
      columns.forEach((column) => {
        if (useLikeSearch) {
          searchConditions.push(`LOWER(${column}) LIKE "%${normalizedTerm.toLowerCase()}%"`);
        } else {
          searchConditions.push(`LOWER(${column}) = "${normalizedTerm.toLowerCase()}"`);
        }
      });

      // Full name searches: handle multiple column combinations
      compositeColumnGroups.forEach((compositeColumn) => {
        if (Array.isArray(compositeColumn) && compositeColumn.length > 1) {
          const compositeExpression = compositeColumn.map((col) => `${col}`).join(", ' ', ");
          if (useLikeSearch) {
            searchConditions.push(`LOWER(CONCAT(${compositeExpression})) LIKE "%${normalizedTerm.toLowerCase()}%"`);
          } else {
            searchConditions.push(`LOWER(CONCAT(${compositeExpression})) = "${normalizedTerm.toLowerCase()}"`);
          }
        }
      });

      const conditionString = searchConditions.join(' OR ');
      sqlObj = sqlObj.where(`(${conditionString})`);
    }

    return sqlObj;
  }

  // Method for datetime filter
  static applyDateFilter(column, startDate, endDate, format = 'DD-MM-YYYY') {
    // Validate and normalize dates
    const momentStart = startDate ? moment(startDate, format, true) : null;
    const momentEnd = endDate ? moment(endDate, format, true) : null;

    // Ensure valid dates before using them
    if (momentStart && momentStart.isValid()) {
      startDate = momentStart.startOf('day').unix();
    } else {
      startDate = null;
    }

    if (momentEnd && momentEnd.isValid()) {
      endDate = momentEnd.endOf('day').unix();
    } else {
      endDate = null;
    }

    // Apply filters based on which dates are provided
    if (startDate && endDate) {
      this.sqlObj.where += ` AND ${column} BETWEEN '${startDate}' AND '${endDate}'`;
    } else if (startDate) {
      this.sqlObj.where += ` AND ${column} >= '${startDate}'`;
    } else if (endDate) {
      this.sqlObj.where += ` AND ${column} <= '${endDate}'`;
    }

    return this;
  }

  // Union method for combining multiple queries (distinct results)
  static union(queries) {
    if (!Array.isArray(queries) || queries.length < 2) {
      throw new Error('Union requires at least 2 queries');
    }

    const unionQuery = queries.join(' UNION ');
    return this.executeQuery(unionQuery, []);
  }

  // Union All method for combining multiple queries (all results including duplicates)
  static unionAll(queries) {
    if (!Array.isArray(queries) || queries.length < 2) {
      throw new Error('Union All requires at least 2 queries');
    }

    const unionQuery = queries.join(' UNION ALL ');
    return this.executeQuery(unionQuery, []);
  }

  // Intersect method for finding common results
  static intersect(queries) {
    if (!Array.isArray(queries) || queries.length < 2) {
      throw new Error('Intersect requires at least 2 queries');
    }

    const intersectQuery = queries.join(' INTERSECT ');
    return this.executeQuery(intersectQuery, []);
  }

  // Except method for finding results in first query but not in others
  static except(query1, query2) {
    if (!query1 || !query2) {
      throw new Error('Except requires exactly 2 queries');
    }

    const exceptQuery = `${query1} EXCEPT ${query2}`;
    return this.executeQuery(exceptQuery, []);
  }

  // Basic Transaction method for database transactions
  static async transaction(callback) {
    return new Promise((resolve, reject) => {
      pool.getConnection((err, connection) => {
        if (err) {
          logger.error('Database connection error', { error: err.message, stack: err.stack });
          resolve({ error: err });
          return;
        }

        connection.beginTransaction((err) => {
          if (err) {
            logger.error('Begin transaction error', { error: err.message, stack: err.stack });
            connection.release();
            resolve({ error: err });
            return;
          }

          // Create a transaction context with connection methods
          const transactionContext = {
            query: (sql, params = []) => {
              return new Promise((resolve, reject) => {
                connection.query(sql, params, (err, results) => {
                  if (err) {
                    reject(err);
                  } else {
                    resolve(results);
                  }
                });
              });
            },
            execute: (sql, params = []) => {
              return new Promise((resolve, reject) => {
                connection.execute(sql, params, (err, results) => {
                  if (err) {
                    reject(err);
                  } else {
                    resolve(results);
                  }
                });
              });
            },
            commit: () => {
              return new Promise((resolve, reject) => {
                connection.commit((err) => {
                  if (err) {
                    reject(err);
                  } else {
                    resolve();
                  }
                });
              });
            },
            rollback: () => {
              return new Promise((resolve, reject) => {
                connection.rollback((err) => {
                  if (err) {
                    reject(err);
                  } else {
                    resolve();
                  }
                });
              });
            },
            release: () => {
              connection.release();
            },
          };

          // Execute the callback with transaction context
          Promise.resolve(callback(transactionContext))
            .then((result) => {
              connection.commit((err) => {
                if (err) {
                  logger.error('Transaction commit error', { error: err.message, stack: err.stack });
                  connection.rollback(() => {
                    connection.release();
                    resolve({ error: err });
                  });
                  return;
                }
                connection.release();
                resolve(result);
              });
            })
            .catch((error) => {
              logger.error('Transaction execution error', { error: error.message, stack: error.stack });
              connection.rollback(() => {
                connection.release();
                resolve({ error });
              });
            });
        });
      });
    });
  }

  // Transaction with automatic retry on deadlock
  static async transactionWithRetry(callback, maxRetries = 3) {
    let retries = 0;

    while (retries < maxRetries) {
      try {
        const result = await this.transaction(callback);
        if (result.error && result.error.code === 'ER_LOCK_DEADLOCK') {
          retries++;
          logger.warn(`Database deadlock detected, retrying transaction`, { retries, maxRetries });
          await new Promise((resolve) => setTimeout(resolve, Math.pow(2, retries) * 100));
          continue;
        }
        return result;
      } catch (error) {
        if (error.code === 'ER_LOCK_DEADLOCK' && retries < maxRetries - 1) {
          retries++;
          logger.warn(`Database deadlock detected, retrying transaction`, { retries, maxRetries });
          await new Promise((resolve) => setTimeout(resolve, Math.pow(2, retries) * 100));
          continue;
        }
        throw error;
      }
    }

    throw new Error(`Transaction failed after ${maxRetries} retries`);
  }

  // Batch Transaction for multiple operations
  static async batchTransaction(operations) {
    if (!Array.isArray(operations) || operations.length === 0) {
      throw new Error('Operations array is required');
    }

    return this.transaction(async (tx) => {
      const results = [];

      for (const operation of operations) {
        if (typeof operation === 'function') {
          const result = await operation(tx);
          results.push(result);
        } else if (operation.sql && operation.params) {
          const result = await tx.query(operation.sql, operation.params);
          results.push(result);
        } else {
          throw new Error('Invalid operation format');
        }
      }

      return results;
    });
  }

  // Nested Transaction (Savepoint) support
  static async nestedTransaction(callback) {
    return this.transaction(async (tx) => {
      // Create savepoint
      await tx.query('SAVEPOINT sp1');

      try {
        const result = await callback(tx);
        await tx.query('RELEASE SAVEPOINT sp1');
        return result;
      } catch (error) {
        await tx.query('ROLLBACK TO SAVEPOINT sp1');
        throw error;
      }
    });
  }

  // Transaction with timeout
  static async transactionWithTimeout(callback, timeoutMs = 30000) {
    return Promise.race([
      this.transaction(callback),
      new Promise((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Transaction timeout after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  }
}

const prepareWhere = (param) => {
  let whereStr = ` WHERE 1=1  `;
  let data = [];
  if (param.ID && (param.ID.length > 0 || param.ID > 0)) {
    whereStr += ` AND ID = ?`;
    data.push(param.ID);
  } else if (param.where && param.where.length > 0) {
    whereStr += ' AND ' + param.where;
    if (param.whereData && param.whereData.length > 0) data = param.whereData;
  } else {
    whereStr = 'ERROR';
  }
  return { whereStr, data };
};

module.exports = DB;
