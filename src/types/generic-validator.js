/**
 * Generic Interface Validator
 * A universal validator that can validate any object against any interface definition
 */

const { EnhancedInterfaces } = require('./interface-converter');

/**
 * Validates a value against a type definition
 * @param {any} value - The value to validate
 * @param {Function|String} typeDef - The type definition (constructor or type string)
 * @param {boolean} allowNull - Whether null values are allowed
 * @returns {boolean} - True if valid
 */
const validateType = (value, typeDef, allowNull = false) => {
  // Handle union types first (e.g., "IPaginationInfo | null")
  if (typeof typeDef === 'string' && typeDef.includes('|')) {
    const types = typeDef.split('|').map((t) => t.trim());
    return types.some((type) => validateType(value, type, true));
  }

  // Handle null values
  if (value === null) {
    return allowNull;
  }

  // Handle undefined values
  if (value === undefined) {
    return false;
  }

  // Handle string type definitions
  if (typeof typeDef === 'string') {
    const lower = typeDef.toLowerCase();

    switch (lower) {
      case 'string':
        return typeof value === 'string';
      case 'number':
        return typeof value === 'number' && !isNaN(value);
      case 'boolean':
        return typeof value === 'boolean';
      case 'object':
        return typeof value === 'object' && value !== null;
      case 'array':
        return Array.isArray(value);
      case 'function':
        return typeof value === 'function';
      default: {
        // Try resolving named interfaces (e.g., IPaginationInfo)
        let namedInterface = EnhancedInterfaces[typeDef] || EnhancedInterfaces[typeDef.replace(/^i/, 'I')];
        if (!namedInterface) {
          const matchKey = Object.keys(EnhancedInterfaces).find((k) => k.toLowerCase() === typeDef.toLowerCase());
          if (matchKey) {
            namedInterface = EnhancedInterfaces[matchKey];
          }
        }
        if (namedInterface) {
          const validate = createValidator(namedInterface);
          return validate(value);
        }
        return false;
      }
    }
  }

  // Handle constructor functions
  if (typeof typeDef === 'function') {
    return value instanceof typeDef;
  }

  // Handle nested object schema (already converted interface object)
  if (typeof typeDef === 'object' && typeDef !== null) {
    const validate = createValidator(typeDef);
    return validate(value);
  }

  return false;
};

/**
 * Validates an object against an interface definition
 * @param {Object} obj - The object to validate
 * @param {Object} interfaceDef - The interface definition object
 * @param {Object} options - Validation options
 * @returns {Object} - Validation result with isValid and errors
 */
const validateInterface = (obj, interfaceDef, options = {}) => {
  const {
    strict = false, // If true, object must not have extra properties
    allowMissing = false, // If true, missing required properties are allowed
    customValidators = {}, // Custom validation functions for specific fields
  } = options;

  const errors = [];

  if (!obj || typeof obj !== 'object') {
    return {
      isValid: false,
      errors: ['Object is required and must be a valid object'],
    };
  }

  // Check all required properties in the interface
  for (const [key, typeDef] of Object.entries(interfaceDef)) {
    const value = obj[key];

    // Check if property exists
    if (value === undefined) {
      if (!allowMissing) {
        errors.push(`Property '${key}' is required`);
      }
      continue;
    }

    // Use custom validator if available
    if (customValidators[key]) {
      const customResult = customValidators[key](value);
      if (customResult !== true) {
        errors.push(`Property '${key}': ${customResult}`);
      }
      continue;
    }

    // Validate the type
    const isValid = validateType(value, typeDef);
    if (!isValid) {
      errors.push(`Property '${key}' must be of type ${typeDef}`);
    }
  }

  // In strict mode, check for extra properties
  if (strict) {
    const interfaceKeys = Object.keys(interfaceDef);
    const objectKeys = Object.keys(obj);
    const extraKeys = objectKeys.filter((key) => !interfaceKeys.includes(key));

    if (extraKeys.length > 0) {
      errors.push(`Extra properties not allowed: ${extraKeys.join(', ')}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Creates a validator function for a specific interface
 * @param {Object} interfaceDef - The interface definition
 * @param {Object} options - Validation options
 * @returns {Function} - Validator function
 */
const createValidator = (interfaceDef, options = {}) => {
  return (obj) => {
    const result = validateInterface(obj, interfaceDef, options);
    return result.isValid;
  };
};

/**
 * Creates a detailed validator function that returns validation results
 * @param {Object} interfaceDef - The interface definition
 * @param {Object} options - Validation options
 * @returns {Function} - Detailed validator function
 */
const createDetailedValidator = (interfaceDef, options = {}) => {
  return (obj) => validateInterface(obj, interfaceDef, options);
};

/**
 * Validates multiple objects against the same interface
 * @param {Array} objects - Array of objects to validate
 * @param {Object} interfaceDef - The interface definition
 * @param {Object} options - Validation options
 * @returns {Object} - Validation results for all objects
 */
const validateMultiple = (objects, interfaceDef, options = {}) => {
  if (!Array.isArray(objects)) {
    return {
      isValid: false,
      errors: ['Input must be an array of objects'],
    };
  }

  const results = objects.map((obj, index) => ({
    index,
    ...validateInterface(obj, interfaceDef, options),
  }));

  const allValid = results.every((result) => result.isValid);
  const allErrors = results.flatMap((result) => result.errors.map((error) => `[${result.index}]: ${error}`));

  return {
    isValid: allValid,
    results,
    errors: allErrors,
  };
};

/**
 * Common validation patterns and custom validators
 */
const commonValidators = {
  email: (value) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value) || 'Invalid email format';
  },

  phone: (value) => {
    const phoneRegex = /^\d{10}$/;
    return phoneRegex.test(value) || 'Phone must be 10 digits';
  },

  positiveNumber: (value) => {
    return (typeof value === 'number' && value > 0) || 'Must be a positive number';
  },

  nonEmptyString: (value) => {
    return (typeof value === 'string' && value.trim().length > 0) || 'String cannot be empty';
  },

  validStatus: (value) => {
    return value === 0 || value === 1 || 'Status must be 0 or 1';
  },

  validDate: (value) => {
    return (typeof value === 'number' && value > 0) || 'Must be a valid timestamp';
  },
};

module.exports = {
  validateType,
  validateInterface,
  createValidator,
  createDetailedValidator,
  validateMultiple,
  commonValidators,
};
