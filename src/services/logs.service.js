/**
 * Logs Service
 * Handles reading and clearing log files with pagination and filtering
 */

const fs = require('node:fs').promises;
const path = require('node:path');

const { pagination } = require('@/utils/pagination.util');

const { logger } = require('@/logger');

/**
 * Get logs from all available log files or a specific type
 * @param {Object} params - Parameters for filtering logs
 * @returns {Object} - Formatted response with logs and pagination info
 */
const getLogs = async ({ type = null, page = 1, limit = 50, date = null, level = null, search = null, compact = false } = {}) => {
  try {
    const logsDir = path.join(process.cwd(), 'logs');

    // Get all log files if no specific type is requested
    let logFiles = [];
    if (type) {
      logFiles = [`${type}.log`];
    } else {
      const files = await fs.readdir(logsDir);
      logFiles = files.filter((file) => file.endsWith('.log'));
    }

    if (logFiles.length === 0) {
      return { error: 'NOT_FOUND', message: 'No log files found' };
    }

    let allLogs = [];

    // Read each log file
    for (const file of logFiles) {
      try {
        const filePath = path.join(logsDir, file);
        const content = await fs.readFile(filePath, 'utf8');

        // Split logs by lines and filter out empty lines
        const logs = content.split('\n').filter((line) => line.trim() !== '');

        // Parse each log entry
        logs.forEach((logLine, index) => {
          try {
            // Try to parse as JSON first (structured logs)
            const parsedLog = JSON.parse(logLine);
            const logMsg = typeof parsedLog.message === 'string' ? parsedLog.message : JSON.stringify(parsedLog.message);
            allLogs.push({
              type: file.replace('.log', ''),
              timestamp: parsedLog.timestamp || new Date().toISOString(),
              level: parsedLog.level || 'info',
              message: parsedLog.message || logLine,
              data: parsedLog.data || null,
              lineNumber: index + 1,
              file: file,
            });
          } catch {
            // Parse plain text log format: [timestamp] [LEVEL] message {jsonData}
            // Use a regex that captures the JSON block to the end of the line to support nested braces
            const logMatch = logLine.match(/^\[([^\]]+)\]\s+\[([^\]]+)\]\s+(.+?)(?:\s+(\{.*\}))?$/);

            if (logMatch) {
              const [, timestamp, level, message, jsonData] = logMatch;
              let parsedData = null;

              // Try to parse JSON data if present
              if (jsonData) {
                try {
                  parsedData = JSON.parse(jsonData);
                } catch {
                  parsedData = { raw: jsonData };
                }
              }

              allLogs.push({
                type: file.replace('.log', ''),
                timestamp: timestamp,
                level: level.toLowerCase(),
                message: message,
                data: parsedData,
                lineNumber: index + 1,
                file: file,
              });
            } else {
              // Fallback for unformatted logs
              allLogs.push({
                type: file.replace('.log', ''),
                timestamp: new Date().toISOString(),
                level: 'info',
                message: logLine,
                data: null,
                lineNumber: index + 1,
                file: file,
              });
            }
          }
        });
      } catch (error) {
        // Skip files that can't be read
        logger.error(`Error reading log file ${file}:`, { error: error.message });
      }
    }

    // Apply date filter if provided
    if (date) {
      const filterDate = new Date(date);
      allLogs = allLogs.filter((log) => {
        const logDate = new Date(log.timestamp);
        return logDate.toDateString() === filterDate.toDateString();
      });
    }

    // Apply level filter if provided
    if (level) {
      allLogs = allLogs.filter((log) => log.level === level.toLowerCase());
    }

    // Apply search filter if provided
    if (search) {
      const searchTerm = search.toLowerCase();
      allLogs = allLogs.filter((log) => {
        const message = log.message ? log.message.toLowerCase() : '';
        return message.includes(searchTerm);
      });
    }

    // Sort logs by timestamp (newest first)
    allLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Apply pagination
    const totalLogs = allLogs.length;
    const paginationInfo = await pagination(limit, page, totalLogs);

    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    let data = allLogs.slice(startIndex, endIndex);

    // Optionally simplify the log shape for clients
    if (compact) {
      data = data.map((log) => ({
        src: log.file,
        ts: log.timestamp,
        msg: log.message,
        data: log.data ?? null,
      }));
    }

    // Check if no data found
    if (data.length === 0) {
      return { error: 'NO_DATA', message: 'No data found' };
    }

    return {
      data,
      paginationInfo,
    };
  } catch (error) {
    return {
      error: 'INTERNAL_SERVER_ERROR',
      message: error.message || 'Failed to retrieve logs',
    };
  }
};

/**
 * Get available log types
 * @returns {Object} - Response with available log types
 */
const getLogTypes = async () => {
  try {
    const logsDir = path.join(process.cwd(), 'logs');
    const files = await fs.readdir(logsDir);
    const logTypes = files.filter((file) => file.endsWith('.log')).map((file) => file.replace('.log', ''));

    return {
      payload: {
        logTypes: logTypes,
        totalTypes: logTypes.length,
      },
    };
  } catch (error) {
    return {
      error: 'INTERNAL_SERVER_ERROR',
      message: error.message || 'Failed to retrieve log types',
    };
  }
};

/**
 * Clear logs from all files or a specific type
 * @param {Object} params - Parameters for clearing logs
 * @returns {Object} - Response indicating success or failure
 */
const clearLogs = async ({ type = null } = {}) => {
  try {
    const logsDir = path.join(process.cwd(), 'logs');

    // Get log files to clear
    let logFiles = [];
    if (type) {
      logFiles = [`${type}.log`];
    } else {
      const files = await fs.readdir(logsDir);
      logFiles = files.filter((file) => file.endsWith('.log'));
    }

    if (logFiles.length === 0) {
      return { error: 'NOT_FOUND', message: 'No log files found to clear' };
    }

    const clearedFiles = [];

    // Clear each log file
    for (const file of logFiles) {
      try {
        const filePath = path.join(logsDir, file);
        await fs.writeFile(filePath, '', 'utf8');
        clearedFiles.push(file);
      } catch (error) {
        logger.error(`Error clearing log file ${file}:`, { error: error.message });
      }
    }

    return {
      payload: {
        clearedFiles: clearedFiles,
        totalCleared: clearedFiles.length,
      },
    };
  } catch (error) {
    return {
      error: 'INTERNAL_SERVER_ERROR',
      message: error.message || 'Failed to clear logs',
    };
  }
};

module.exports = {
  getLogs,
  getLogTypes,
  clearLogs,
};
