/**
 * Unified Interface Validators
 * Uses the generic validator to validate all interfaces
 */

const { createValidator, createDetailedValidator, commonValidators } = require('./generic-validator');
const { EnhancedInterfaces } = require('./interface-converter');

/**
 * Custom validators for specific fields that need special validation
 */
const customValidators = {
  IBaseResponse: {
    status: (value) => value === 0 || value === 1 || 'Status must be 0 or 1',
  },

  IUser: {
    email: commonValidators.email,
    phone: commonValidators.phone,
    status: commonValidators.validStatus,
    created_at: commonValidators.validDate,
    lastLogin: commonValidators.validDate,
  },

  IMailRequest: {
    email: commonValidators.email,
  },

  IJwtPayload: {
    email: (value) => value === null || commonValidators.email(value) === true || 'Invalid email format',
    iat: commonValidators.validDate,
    exp: commonValidators.validDate,
  },

  IFileUpload: {
    size: commonValidators.positiveNumber,
  },

  ITerm: {
    created_at: commonValidators.validDate,
    updated_at: commonValidators.validDate,
  },

  ITermType: {
    created_at: commonValidators.validDate,
    updated_at: commonValidators.validDate,
    trashed_at: (value) => value === null || commonValidators.validDate(value) === true || 'Invalid date',
  },

  IAnalyticsData: {
    dateRange: (value) => {
      if (!value || typeof value !== 'object') return 'DateRange must be an object';
      if (typeof value.start !== 'string' || typeof value.end !== 'string') {
        return 'DateRange start and end must be strings';
      }
      return true;
    },
  },

  ISendResetLinkRequest: {
    email: commonValidators.email,
  },
};

/**
 * Create all validators using the generic validator
 */
const validators = {};

// Create simple validators (return boolean)
Object.keys(EnhancedInterfaces).forEach((interfaceName) => {
  const interfaceDef = EnhancedInterfaces[interfaceName];
  const customValidator = customValidators[interfaceName] || {};

  validators[`validate${interfaceName.replace('I', '')}`] = createValidator(interfaceDef, {
    customValidators: customValidator,
  });
});

// Create detailed validators (return validation results)
const detailedValidators = {};
Object.keys(EnhancedInterfaces).forEach((interfaceName) => {
  const interfaceDef = EnhancedInterfaces[interfaceName];
  const customValidator = customValidators[interfaceName] || {};

  detailedValidators[`validate${interfaceName.replace('I', '')}Detailed`] = createDetailedValidator(interfaceDef, {
    customValidators: customValidator,
  });
});

/**
 * Universal validator function that can validate any interface by name
 * @param {string} interfaceName - Name of the interface (e.g., 'IUser', 'IMailRequest')
 * @param {Object} obj - Object to validate
 * @param {Object} options - Validation options
 * @returns {Object} - Validation result
 */
const validateByInterfaceName = (interfaceName, obj, options = {}) => {
  const interfaceDef = EnhancedInterfaces[interfaceName];
  if (!interfaceDef) {
    return {
      isValid: false,
      errors: [`Unknown interface: ${interfaceName}`],
    };
  }

  const customValidator = customValidators[interfaceName] || {};
  const { createDetailedValidator } = require('./generic-validator');

  // For IBaseResponse, allow missing paginationInfo field
  const validationOptions = {
    customValidators: customValidator,
    allowMissing: interfaceName === 'IBaseResponse', // Allow missing fields for base response
    ...options,
  };

  return createDetailedValidator(interfaceDef, validationOptions)(obj);
};

/**
 * Creates a standardized API response
 * @param {Object} data - Response data
 * @param {string} message - Response message
 * @param {string} messageCode - Message code
 * @param {Object} paginationInfo - Pagination information (optional)
 * @returns {Object} - Standardized API response
 */
const createAPIResponse = (data, message, messageCode, paginationInfo = null) => {
  const response = {
    status: 1,
    messageCode: messageCode || 'SUCCESS',
    message: message || 'Data fetched successfully.',
    payload: typeof data === 'undefined' || data === null ? {} : data,
  };

  if (paginationInfo && validators.validatePaginationInfo(paginationInfo)) {
    response.paginationInfo = paginationInfo;
  }

  return response;
};

/**
 * Creates a standardized error response
 * @param {string} message - Error message
 * @param {string} messageCode - Error code
 * @param {Object} payload - Additional error data (optional)
 * @returns {Object} - Standardized error response
 */
const createErrorResponse = (message, messageCode, payload = {}) => {
  return {
    status: 0,
    messageCode: messageCode || 'INTERNAL_SERVER_ERROR',
    message: message || 'An error occurred',
    payload: payload,
  };
};

module.exports = {
  // Simple validators (backward compatible)
  ...validators,

  // Detailed validators
  ...detailedValidators,

  // Explicit exports for IDE intellisense
  validateUser: validators.validateUser,
  validateMailRequest: validators.validateMailRequest,
  validateUserDetailed: detailedValidators.validateUserDetailed,
  validateMailRequestDetailed: detailedValidators.validateMailRequestDetailed,

  // Utility functions
  validateByInterfaceName,
  createAPIResponse,
  createErrorResponse,

  // Enhanced interfaces for reference
  EnhancedInterfaces,

  // Custom validators for reference
  customValidators,
};
