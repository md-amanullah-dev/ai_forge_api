/**
 * Logs Controller
 * Handles HTTP requests for log management operations
 */

const { MessageCode } = require('@/types');

const FilterBuilder = require('@/utils/filterBuilder.util');
const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const GeneralHelper = require('@/helpers/general.helper');

const { LogsService } = require('@/services');

// Filter schema configuration for logs endpoints
const logsFilterSchema = {
  type: {
    type: 'string',
    required: false,
    enum: ['error', 'info', 'warn', 'debug'],
  },
  compact: {
    type: 'boolean',
    required: false,
    default: true,
  },
  date: {
    type: 'date',
    required: false,
  },
  level: {
    type: 'string',
    required: false,
    enum: ['error', 'warn', 'info', 'debug'],
  },
  search: {
    type: 'string',
    required: false,
  },
};

/**
 * Get logs with pagination and filtering
 * @returns {Object} - Response with logs and pagination info
 */
const getLogs = async (req, res) => {
  try {
    // Use FilterEngine to process query parameters
    const filterEngine = new FilterEngine(req.query, {
      schema: logsFilterSchema,
      enablePagination: true,
      enableSorting: false,
      strictValidation: true,
      rejectUnknownFields: false,
      keyMapping: {
        q: 'search',
      },
      defaultPagination: {
        page: 1,
        limit: 50,
        maxLimit: 1000,
      },
    });

    // Build filters with validation
    const filterResult = filterEngine.safeBuild();
    if (!filterResult.success) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: filterResult.errors }, res);
    }

    const { filters, pagination } = filterResult.data;
    // Call service to get logs with processed filters
    const data = await LogsService.getLogs({
      ...filters,
      ...pagination,
    });

    if (data.error) return response(data, res);

    return response(data, res, 'Logs retrieved successfully');
  } catch (error) {
    return response(
      GeneralHelper.createError('Failed to retrieve logs', 'GET_LOGS_ERROR', {
        message: error.message,
      }),
      res
    );
  }
};

/**
 * Get logs by specific type with pagination and filtering
 * @returns {Object} - Response with logs of specific type and pagination info
 */
const getLogsByType = async (req, res) => {
  try {
    const { type } = req.params;
    const reqData = { ...req.query, ...req.params };

    // Use FilterEngine to process query parameters
    const filterEngine = new FilterEngine(reqData, {
      schema: logsFilterSchema,
      enablePagination: true,
      enableSorting: false,
      strictValidation: true,
      rejectUnknownFields: false,
      keyMapping: {
        q: 'search',
      },
      defaultPagination: {
        page: 1,
        limit: 50,
        maxLimit: 1000,
      },
    });

    // Build filters with validation
    const filterResult = filterEngine.safeBuild();
    if (!filterResult.success) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: filterResult.errors }, res);
    }

    const { filters, pagination } = filterResult.data;
    // Call service to get logs by type with processed filters
    const data = await LogsService.getLogs({
      ...filters,
      ...pagination,
    });

    if (data.error) return response(data, res);

    return response(data, res, `Logs of type '${type}' retrieved successfully`);
  } catch (error) {
    return response(
      GeneralHelper.createError('Failed to retrieve logs by type', 'GET_LOGS_BY_TYPE_ERROR', {
        message: error.message,
      }),
      res
    );
  }
};

/**
 * Clear all logs or logs of a specific type
 * @returns {Object} - Response indicating success or failure
 */
const clearLogs = async (req, res) => {
  try {
    // Use FilterBuilder to process and validate parameters
    const filterBuilder = new FilterBuilder(req.params, {
      allowedKeys: ['type'],
      defaultValues: { type: null },
    });

    const filters = filterBuilder.build();

    // Call service to clear logs
    const data = await LogsService.clearLogs({ type: filters.type });

    if (data.error) return response(data, res);

    const message = filters.type ? `Logs of type '${filters.type}' cleared successfully` : 'All logs cleared successfully';

    return response(data, res, message);
  } catch (error) {
    return response(
      GeneralHelper.createError('Failed to clear logs', 'CLEAR_LOGS_ERROR', {
        message: error.message,
      }),
      res
    );
  }
};

/**
 * Get available log types
 * @returns {Object} - Response with available log types
 */
const getLogTypes = async (req, res) => {
  try {
    // Call service to get log types
    const data = await LogsService.getLogTypes();

    if (data.error) return response(data, res);

    return response(data, res, 'Log types retrieved successfully');
  } catch (error) {
    return response(
      GeneralHelper.createError('Failed to retrieve log types', 'GET_LOG_TYPES_ERROR', {
        message: error.message,
      }),
      res
    );
  }
};

module.exports = {
  getLogs,
  getLogTypes,
  getLogsByType,
  clearLogs,
};
