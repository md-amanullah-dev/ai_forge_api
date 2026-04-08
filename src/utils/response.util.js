const ENV = require('@/config/env');

const { HttpStatus, MessageCode, createAPIResponse, createErrorResponse, validateByInterfaceName } = require('@/types');

const { validateInput } = require('@/validations');

const { getClientIp } = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('ResponseUtil');

/**
 * Generic request handler, handles a request by validating the input,
 * executing the provided action, and returning the appropriate response.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Object} validator - Validation schema (optional)
 * @param {Function} action - Service method to execute
 * @param {string} successMessage - Success message
 */
const request = async (req, res, validator, action, successMessage, callback) => {
  try {
    const { ID } = req.params;
    const ip = getClientIp(req);
    ENV.USER_CONTEXT.USER_IP = ip;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      const errorResult = { error: MessageCode.BAD_REQUEST };
      if (callback) {
        return callback(errorResult);
      }
      return response(errorResult, res, 'Invalid ID');
    }

    // Skip validation if no validator is provided
    if (validator) {
      const errors = validateInput(validator, req.body);
      if (errors) {
        const errorResult = { error: MessageCode.VALIDATION_ERROR, message: errors };
        if (callback) {
          return callback(errorResult);
        }
        return response(errorResult, res);
      }
    }

    const params = ID ? { ID, data: req.body } : { ...req.body };
    const rsData = await action(params);

    // Handle error from action
    if (rsData.error) {
      if (callback) {
        return callback(rsData);
      }
      return response(rsData, res);
    }

    // If callback is provided, call it with the result
    if (callback) {
      return callback(rsData);
    }

    // Default behavior - send response
    return response(rsData, res, successMessage);
  } catch (error) {
    logger.error('Unhandled error in request handler', { error: error.message, stack: error.stack });
    const errorResult = { error: MessageCode.INTERNAL_SERVER_ERROR };

    // Call the callback with error if it exists
    if (callback) {
      return callback(errorResult);
    }

    return response(errorResult, res);
  }
};

/**
 * Generates a response object based on the provided data and sends it as the HTTP response.
 *
 * @param {Object} rsData - The data to be included in the response.
 * @param {Object} res - The HTTP response object.
 * @param {string} [customMessage] - An optional custom success message to be included in the response.
 * @param {number} [customStatus] - An optional custom HTTP status code to be used in the response.
 * @returns {Object} - The generated response object.
 */
const response = (rsData, res, customMessage = null, customStatus = null, responseStatus = 1) => {
  const reservedKeys = new Set([
    'payload',
    'data',
    'paginationInfo',
    'error',
    'message',
    'messageCode',
    'insertId',
    'affectedRows',
    'fieldCount',
    'info',
    'serverStatus',
    'warningStatus',
    'changedRows',
  ]);

  let message = '';
  let messageCode = '';
  let mod = '';

  const extractPayload = (data) => {
    if (!data || typeof data !== 'object') return { payload: {}, paginationInfo: null };

    let extracted = {};
    let paginationInfo = data.paginationInfo || null;

    if (Object.prototype.hasOwnProperty.call(data, 'payload')) {
      const inner = data.payload;
      if (inner && typeof inner === 'object') {
        if (inner.paginationInfo && !paginationInfo) paginationInfo = inner.paginationInfo;
        extracted = inner.data !== undefined ? inner.data : inner;
      } else {
        extracted = inner;
      }
    } else if (Object.prototype.hasOwnProperty.call(data, 'data')) {
      extracted = data.data;
    } else if (Array.isArray(data) || !data.error) {
      extracted = data;
    }

    if (data.insertId) {
      mod = 'add';
      extracted = { _id: data.insertId };
    } else if (data.affectedRows) {
      mod = 'edit';
      extracted = { affectedRows: data.affectedRows };
    }

    // Merge extra fields
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const extras = {};
      Object.keys(data).forEach((key) => {
        if (!reservedKeys.has(key)) {
          extras[key] = data[key];
        }
      });

      if (Object.keys(extras).length > 0) {
        if (extracted === null || typeof extracted !== 'object' || Array.isArray(extracted)) {
          extracted = { data: extracted };
        }
        Object.assign(extracted, extras);
      }
    }

    // Cleanup paginationInfo from payload
    if (extracted && typeof extracted === 'object' && !Array.isArray(extracted)) {
      delete extracted.paginationInfo;
    }

    return { payload: extracted || {}, paginationInfo };
  };

  if (!rsData || rsData.error) {
    message = customMessage || `An error occurred. Please try again later.`;
    let code = customStatus || HttpStatus.INTERNAL_SERVER_ERROR;

    if (rsData && (rsData.error !== '' || rsData.message)) {
      if (rsData.error === MessageCode.UNAUTHORIZED) {
        code = HttpStatus.UNAUTHORIZED;
      }
      if (rsData.error === MessageCode.FORBIDDEN) {
        code = HttpStatus.FORBIDDEN;
      }
      if (rsData.error === MessageCode.INVALID_TOKEN || rsData.error === MessageCode.TOKEN_EXPIRED) {
        code = HttpStatus.UNAUTHORIZED;
      }
      if (rsData.error === MessageCode.TOO_MANY_REQUESTS) {
        code = HttpStatus.TOO_MANY_REQUESTS;
      }
      if (rsData.error === MessageCode.DUPLICATE_ERROR) {
        code = HttpStatus.SUCCESS;
      }
      if (rsData.error === MessageCode.UNPROCESSABLE_ENTITY) {
        code = HttpStatus.UNPROCESSABLE_ENTITY;
      }
      if (rsData.error === MessageCode.VALIDATION_ERROR || rsData.error === MessageCode.BAD_REQUEST) {
        code = HttpStatus.BAD_REQUEST;
      }
      if (rsData.error === MessageCode.NOT_FOUND || rsData.error === MessageCode.EMPTY_RESPONSE) {
        code = HttpStatus.NOT_FOUND;
      }
      if (rsData.error === MessageCode.NO_CONTENT) {
        code = HttpStatus.NO_CONTENT;
      }
      if (rsData.error === MessageCode.NO_DATA) {
        code = HttpStatus.SUCCESS;
      }
      if (rsData.error === MessageCode.NO_CHANGE) {
        code = HttpStatus.NO_CHANGE;
      }
      if (
        rsData.error === MessageCode.EMAIL_NOT_FOUND ||
        rsData.error === MessageCode.SUBJECT_NOT_FOUND ||
        rsData.error === MessageCode.IS_TPL_REQUIRED_NOT_FOUND ||
        rsData.error === MessageCode.HTML_NOT_FOUND ||
        rsData.error === MessageCode.TEMPLATE_PATH_NOT_FOUND ||
        rsData.error === MessageCode.MAIL_NOT_SENT
      ) {
        code = HttpStatus.BAD_REQUEST;
      }
      if (
        rsData.error === MessageCode.INVALID_ERROR ||
        rsData.error === MessageCode.INVALID_PHONE ||
        rsData.error === MessageCode.INVALID_EMAIL ||
        rsData.error === MessageCode.INVALID_URL ||
        rsData.error === MessageCode.INVALID_CORPORATE_EMAIL
      ) {
        code = HttpStatus.BAD_REQUEST;
      }
      if (
        rsData.error === MessageCode.INSERT_ERROR ||
        rsData.error === MessageCode.UPDATE_ERROR ||
        rsData.error === MessageCode.DELETE_ERROR
      ) {
        code = HttpStatus.INTERNAL_SERVER_ERROR;
      }

      messageCode = rsData.error;
      message = customMessage || rsData.message || `An error occurred.`;
    }

    const { payload: errorPayload } = extractPayload(rsData);
    const errorResponse = createErrorResponse(message, messageCode, errorPayload);

    if (!validateByInterfaceName('IBaseResponse', errorResponse).isValid) {
      logger.error('Invalid error response format generated', { errorResponse });
      const fallbackResponse = createErrorResponse('Response format is invalid', MessageCode.INTERNAL_SERVER_ERROR, {});
      return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(fallbackResponse);
    }

    return res.status(code).json(errorResponse);
  }

  const { payload, paginationInfo } = extractPayload(rsData);

  let code = customStatus || HttpStatus.SUCCESS;
  // Always treat successful processing as success, even if payload is empty
  {
    message = customMessage || `Data fetched successfully.`;
    messageCode = MessageCode.SUCCESS;
    switch (mod) {
      case 'add':
        code = HttpStatus.CREATED;
        message = customMessage || 'Data added successfully';
        break;
      case 'edit':
        code = HttpStatus.SUCCESS;
        message = customMessage || 'Data updated successfully';
        break;
    }
  }

  // Build final success response with top-level paginationInfo
  const successResponse = createAPIResponse(payload, message, messageCode, paginationInfo || undefined);

  // Validate the response format
  if (!validateByInterfaceName('IBaseResponse', successResponse).isValid) {
    logger.error('Invalid response format generated', { successResponse });
    const fallbackResponse = createAPIResponse({}, 'Response format is invalid', MessageCode.INTERNAL_SERVER_ERROR);
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(fallbackResponse);
  }

  return res.status(code).json(successResponse);
};

module.exports = {
  request,
  response,
  responseCode: HttpStatus,
};
