const DB = require('@/config/db');
const ENV = require('@/config/env');

const { cleanString } = require('@/helpers/general.helper');

const { logger, LogLevel } = require('@/logger');

const { pagination } = require('./pagination.util');

// Helper function to check if SQL printing should be allowed
const shouldPrintSql = (printsql = false) => {
  // In production mode, only print SQL if explicitly enabled via environment variable
  if (ENV.NODE_ENV === 'production') {
    return printsql && ENV.SQL_PRINT.ENABLED;
  }
  // In development and other environments, respect the printsql parameter
  return printsql;
};

module.exports = {
  create: async (tableName, dataObj, printsql = false) => {
    try {
      return new Promise((resolve, reject) => {
        let query = `INSERT INTO ${tableName} SET ?`;
        DB.query(query, dataObj, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }

          if (err) {
            logger.error('Database error in create function', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Error in create function', { error: err.message, stack: err.stack });
    }
  },

  update: async (tableName, dataObj, where, printsql = false) => {
    try {
      return new Promise(async (resolve, reject) => {
        // Handle different function signatures
        // If dataObj is a simple object (not array), convert it to the expected format
        let processedDataObj;
        let processedWhere;
        let processedPrintSql = false;

        // Check if this is the new signature: update(tableName, simpleDataObject, whereConditionsArray, printsql)
        // or legacy signature: update(tableName, complexDataArray, whereConditionsArray, printsql)
        if (Array.isArray(dataObj) && dataObj.length > 0 && dataObj[0].key && dataObj[0].valueType) {
          // Legacy format - dataObj is already in the expected format
          processedDataObj = dataObj;
          processedWhere = where;
          processedPrintSql = printsql || false;
        } else if (typeof dataObj === 'object' && !Array.isArray(dataObj)) {
          // New format - dataObj is a simple object, convert it
          processedDataObj = Object.keys(dataObj).map((key) => ({
            key: key,
            value: dataObj[key],
            valueType: typeof dataObj[key] === 'string' ? 'string' : 'number',
          }));
          processedWhere = where;
          processedPrintSql = printsql || false;
        } else {
          resolve({ error: 'Invalid dataObj format. Expected object or array of {key, value, valueType} objects.' });
          return;
        }

        // Validate where conditions
        if (!processedWhere || !Array.isArray(processedWhere) || processedWhere.length === 0) {
          resolve({ error: 'WHERE conditions are required for update operation.' });
          return;
        }

        let updateSql = `UPDATE ${tableName} SET`;
        await Promise.all(
          processedDataObj.map(async (dt, indxDt) => {
            if (dt.valueType == 'string') {
              let value = cleanString(dt.value);
              updateSql += ` ${dt.key} = "${value}"`;
            } else {
              updateSql += ` ${dt.key} = ${dt.value}`;
            }
            if (indxDt < processedDataObj.length - 1) {
              updateSql += ',';
            }
          })
        );

        updateSql += ' WHERE';
        await Promise.all(
          processedWhere.map(async (whr, indxWhr) => {
            if (whr.valueType == 'string') {
              updateSql += ` ${whr.key} ${whr.operator} "${whr.value}"`;
            } else {
              updateSql += ` ${whr.key} ${whr.operator} ${whr.value}`;
            }
            if (indxWhr < processedWhere.length - 1) {
              updateSql += ` ${whr.condition}`;
            }
          })
        );

        DB.query(updateSql, function (err, recordset) {
          if (shouldPrintSql(processedPrintSql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }

          if (err) {
            logger.error('Database error in update function', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Error in update function', { error: err.message, stack: err.stack });
    }
  },

  delete: async (tableName, where, printsql = false) => {
    try {
      return new Promise(async (resolve, reject) => {
        let deleteSql = `DELETE FROM ${tableName} WHERE`;
        await Promise.all(
          where.map(async (whr, indxWhr) => {
            if (whr.valueType == 'string') {
              deleteSql += ` ${whr.key} ${whr.operator} "${whr.value}"`;
            } else {
              deleteSql += ` ${whr.key} ${whr.operator} ${whr.value}`;
            }
            if (indxWhr < where.length - 1) {
              deleteSql += ` ${whr.condition}`;
            }
          })
        );

        DB.query(deleteSql, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }

          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
    }
  },

  trash: async (tableName, where, trashed_at = true, trashed_by = true, printsql = false) => {
    try {
      return new Promise(async (resolve, reject) => {
        let trashData = [];
        let trashSql = `UPDATE ${tableName} SET`;

        // Add trashed_at field if enabled
        if (trashed_at) {
          trashData.push({
            key: 'trashed_at',
            value: Math.floor(new Date().getTime() / 1000),
            valueType: 'number',
          });
        }

        // Add trashed_by field if enabled and USER_ID is available
        if (trashed_by && ENV.USER_CONTEXT.USER_ID) {
          trashData.push({
            key: 'trashed_by',
            value: ENV.USER_CONTEXT.USER_ID ?? 0,
            valueType: 'number',
          });
        }

        // If no trash fields to set, return error
        if (trashData.length === 0) {
          resolve({ error: 'No trash fields to set' });
          return;
        }

        // Build SET clause
        await Promise.all(
          trashData.map(async (dt, indxDt) => {
            if (dt.valueType == 'string') {
              let value = cleanString(dt.value);
              trashSql += ` ${dt.key} = "${value}"`;
            } else {
              trashSql += ` ${dt.key} = ${dt.value}`;
            }
            if (indxDt < trashData.length - 1) {
              trashSql += ',';
            }
          })
        );

        // Build WHERE clause
        trashSql += ' WHERE';
        await Promise.all(
          where.map(async (whr, indxWhr) => {
            if (whr.valueType == 'string') {
              trashSql += ` ${whr.key} ${whr.operator} "${whr.value}"`;
            } else {
              trashSql += ` ${whr.key} ${whr.operator} ${whr.value}`;
            }
            if (indxWhr < where.length - 1) {
              trashSql += ` ${whr.condition}`;
            }
          })
        );

        DB.query(trashSql, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }

          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
    }
  },

  execute: async (query, printsql = false) => {
    try {
      return new Promise((resolve, reject) => {
        DB.query(query, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }

          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
    }
  },

  get: async (queryObj, printsql = false) => {
    try {
      return new Promise((resolve, reject) => {
        if (typeof queryObj == 'object') {
          let data = queryObj.select && queryObj.select != '' ? 'SELECT ' + queryObj.select : ' SELECT * ';
          let baseQuery = ' FROM ' + queryObj.from;
          baseQuery += queryObj.where && queryObj.where != '' ? ' WHERE ' + queryObj.where : ' WHERE 1 ';
          let groupBy = queryObj.groupBy && queryObj.groupBy != '' ? ' GROUP BY ' + queryObj.groupBy : '';
          let orderBy = queryObj.orderBy && queryObj.orderBy != '' ? ' ORDER BY ' + queryObj.orderBy : '';
          sqlData = `${data} ${baseQuery} ${groupBy} ${orderBy}`;
        } else if (typeof queryObj == 'string') {
          sqlData = `SELECT * FROM ${queryObj} WHERE 1 LIMIT 1000`;
        } else {
          resolve({ status: 0, message: 'Wrong query' });
        }

        DB.query(sqlData, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }
          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
    }
  },

  find: async (queryObj, printsql = false) => {
    try {
      return new Promise((resolve, reject) => {
        if (typeof queryObj == 'object') {
          let data = queryObj.select && queryObj.select != '' ? 'SELECT ' + queryObj.select : ' SELECT * ';
          let baseQuery = ' FROM ' + queryObj.from;
          baseQuery += queryObj.where && queryObj.where != '' ? ' WHERE ' + queryObj.where : ' WHERE 1 ';
          let groupBy = queryObj.groupBy && queryObj.groupBy != '' ? ' GROUP BY ' + queryObj.groupBy : ' ';
          let orderBy = queryObj.orderBy && queryObj.orderBy != '' ? ' ORDER BY ' + queryObj.orderBy : ' ';
          sqlData = `${data} ${baseQuery} ${groupBy} ${orderBy}`;
        } else if (typeof queryObj == 'string') {
          sqlData = `SELECT * FROM ${queryObj} WHERE 1 LIMIT 1000`;
        } else {
          resolve({ status: 0, message: 'Wrong query' });
        }

        DB.query(sqlData, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }
          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            if (recordset.length > 0) resolve(recordset[0]);
            else resolve({});
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
    }
  },

  paginate: async (queryObj, printsql = false) => {
    try {
      return new Promise((resolve, reject) => {
        let data = 'SELECT ' + queryObj.select;
        let baseQuery = ' FROM ' + queryObj.from;
        baseQuery += queryObj.where && queryObj.where != '' ? ' WHERE ' + queryObj.where : ' WHERE 1 ';
        let groupBy = queryObj.groupBy && queryObj.groupBy != '' ? ' GROUP BY ' + queryObj.groupBy : '';
        let having = queryObj.having && queryObj.having != '' ? ' HAVING ' + queryObj.having : '';
        let orderBy = queryObj.orderBy && queryObj.orderBy != '' ? ' ORDER BY ' + queryObj.orderBy : '';
        let key = queryObj.key || 'ID';
        let page = queryObj.page && queryObj.page != '' && queryObj.page > 1 ? queryObj.page : 1;
        let records = queryObj.records && queryObj.records != '' && queryObj.records > 0 ? queryObj.records : 0;

        let start = (page - 1) * records;
        sqlData = `${data} ${baseQuery} ${groupBy} ${having} ${orderBy}`;
        if (records > 0) sqlData += `  LIMIT ${start}, ${records}`;
        //let rsData = await execute(sqlData);
        DB.query(sqlData, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }
          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            let sqlTotRc =
              `SELECT COUNT(DISTINCT ` +
              key +
              `) as totalCols
                        ${baseQuery} ${having}`;
            DB.query(sqlTotRc, async function (err, totset) {
              if (shouldPrintSql(printsql)) {
                logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
              }
              let paginationInfo = {};
              if (!err) {
                let totRecords = totset.length > 0 ? totset[0].totalCols : 0;
                paginationInfo = await pagination(records, page, totRecords);
              }
              resolve({ payload: recordset, paginationInfo: paginationInfo });
            });
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
    }
  },

  // Union function for combining multiple queries (distinct results)
  union: async (queries, printsql = false) => {
    try {
      if (!Array.isArray(queries) || queries.length < 2) {
        throw new Error('Union requires at least 2 queries');
      }

      const unionQuery = queries.join(' UNION ');
      return new Promise((resolve, reject) => {
        DB.query(unionQuery, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }
          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
      return { error: err };
    }
  },

  // Union All function for combining multiple queries (all results including duplicates)
  unionAll: async (queries, printsql = false) => {
    try {
      if (!Array.isArray(queries) || queries.length < 2) {
        throw new Error('Union All requires at least 2 queries');
      }

      const unionQuery = queries.join(' UNION ALL ');
      return new Promise((resolve, reject) => {
        DB.query(unionQuery, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }
          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
      return { error: err };
    }
  },

  // Intersect function for finding common results
  intersect: async (queries, printsql = false) => {
    try {
      if (!Array.isArray(queries) || queries.length < 2) {
        throw new Error('Intersect requires at least 2 queries');
      }

      const intersectQuery = queries.join(' INTERSECT ');
      return new Promise((resolve, reject) => {
        DB.query(intersectQuery, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }
          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
      return { error: err };
    }
  },

  // Except function for finding results in first query but not in second
  except: async (query1, query2, printsql = false) => {
    try {
      if (!query1 || !query2) {
        throw new Error('Except requires exactly 2 queries');
      }

      const exceptQuery = `${query1} EXCEPT ${query2}`;
      return new Promise((resolve, reject) => {
        DB.query(exceptQuery, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }
          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
      return { error: err };
    }
  },

  // Basic Transaction function
  transaction: async (callback) => {
    return new Promise((resolve, reject) => {
      DB.getConnection((err, connection) => {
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

          // Create a transaction context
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
  },

  // Transaction with retry for deadlock handling
  transactionWithRetry: async (callback, maxRetries = 3) => {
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
  },

  // Batch Transaction for multiple operations
  batchTransaction: async (operations) => {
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
  },

  // Transaction with timeout
  transactionWithTimeout: async (callback, timeoutMs = 30000) => {
    return Promise.race([
      this.transaction(callback),
      new Promise((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Transaction timeout after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  },

  /** INSERT OR UPDATE  BASED ON CONDITION */
  save: async (dataObj, printsql = false) => {
    try {
      return new Promise((resolve, reject) => {
        let table = dataObj.table;
        let data = dataObj.data;
        let query = '';
        if (dataObj.id && dataObj.id != '') {
          idName = dataObj.key;
          query =
            'UPDATE ' +
            table +
            ' SET ' +
            Object.keys(data)
              .map((key) => `${key} = ?`)
              .join(', ') +
            ' WHERE ' +
            idName +
            ' = ?';
          data = [...Object.values(data), dataObj.id];
        } else {
          query = 'INSERT INTO ' + table + ' SET ?';
        }

        DB.query(query, data, function (err, recordset) {
          if (shouldPrintSql(printsql)) {
            logger.always(`Executed Query: ${this.sql}`, null, LogLevel.DEBUG);
          }
          if (err) {
            logger.error('Database operation error', { error: err.message, stack: err.stack });
            resolve({ error: err });
          } else {
            resolve(recordset);
          }
        });
      });
    } catch (err) {
      logger.error('Database operation error', { error: err.message, stack: err.stack });
    }
  },
};
