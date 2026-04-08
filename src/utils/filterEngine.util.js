const Joi = require('joi');

const { logger } = require('@/logger');

/**
 * Advanced query parameter processing and validation class
 * Converts URL query parameters into structured filters, pagination, and sorting
 */
class FilterEngine {
  constructor(query = {}, options = {}) {
    // Original query parameters
    this.query = query;

    // Processed data stores
    this.filters = {};
    this.errors = [];
    this.pagination = {};
    this.sorting = {};

    // Default configuration optimized for common use cases
    this.options = {
      // === CORE PROCESSING OPTIONS ===
      parseNumbers: true, // Convert string numbers to actual numbers
      parseBooleans: true, // Convert string booleans to actual booleans
      parseArrays: true, // Convert comma-separated strings to arrays
      parseDates: true, // Convert string dates to Date objects
      parseNestedObjects: true, // Support dot notation for nested objects
      sanitizeStrings: true, // Remove HTML tags from strings
      trimStrings: true, // Trim whitespace from strings
      caseSensitive: false, // Case insensitive string processing
      skipEmptyValues: false, // Skip empty string values

      // === PAGINATION & SORTING OPTIONS ===
      enablePagination: false, // Enable pagination processing
      enableSorting: false, // Enable sorting processing

      // === STRING PROCESSING OPTIONS ===
      likeSanitization: true, // Convert multiple spaces to % for LIKE queries
      likeSanitizationKeys: [], // Array of specific keys to apply likeSanitization to (overrides likeSanitization for these keys only)
      caseSensitiveKeys: [], // Array of specific keys to apply case conversion to (overrides caseSensitive for these keys only)
      trimStringsKeys: [], // Array of specific keys to apply string trimming to (overrides trimStrings for these keys only)
      sanitizeStringsKeys: [], // Array of specific keys to apply HTML sanitization to (overrides sanitizeStrings for these keys only)

      // === DEFAULT VALUE OPTIONS ===
      applyDefaultsForNull: true, // Apply defaults for null values
      applyDefaultsForUndefined: true, // Apply defaults for undefined values

      // === SCHEMA CONFIGURATION ===
      schema: {}, // Field validation schema
      defaultValues: {}, // Default values for fields
      keyMapping: {}, // Map query keys to different field names
      transformers: {}, // Custom value transformers

      // === VALIDATION OPTIONS ===
      validationRules: {}, // Custom validation rules
      requiredFields: {}, // Required field configuration
      strictValidation: true, // Reject fields not in schema
      rejectUnknownFields: true, // Throw error for unknown fields

      // === FIELD TYPE DEFINITIONS ===
      dateFields: [], // Fields that should be treated as dates
      arrayFields: [], // Fields that should be treated as arrays

      // === VALIDATION RULES ===
      minMaxRules: {}, // Minimum and maximum value rules
      enumFields: {}, // Enum value restrictions
      allowNullFields: {}, // Fields that allow null values
      invalidValues: {}, // Invalid values for fields, can include field references like ':field'
      customValidators: {}, // Custom validation functions
      asyncValidators: {}, // Async validation functions

      // === RANGE/OPERATOR SUPPORT ===
      enableOperators: true, // Enable field[operator] syntax
      operatorMap: {
        // Operator mapping
        min: 'gte', // Greater than or equal
        max: 'lte', // Less than or equal
        gte: 'gte', // Greater than or equal
        lte: 'lte', // Less than or equal
        gt: 'gt', // Greater than
        lt: 'lt', // Less than
        ne: 'ne', // Not equal
        in: 'in', // In array
        nin: 'nin', // Not in array
        like: 'like', // Case-sensitive like
        ilike: 'ilike', // Case-insensitive like
      },

      // === PAGINATION & SORTING ===
      paginationFields: {
        // Field names for pagination
        page: 'page', // Current page number
        limit: 'limit', // Items per page
        offset: 'offset', // Offset from start
      },
      sortingFields: {
        // Field names for sorting
        sort: 'sort', // Sort field(s)
        order: 'order', // Sort direction(s)
        sortBy: 'sortBy', // Alternative sort field name
      },
      defaultPagination: {
        // Default pagination values
        page: 1, // Default page
        limit: 20, // Default items per page
        maxLimit: 100, // Maximum allowed limit
      },

      // === SECURITY & FILTERING ===
      allowedKeys: null, // Whitelist of allowed keys
      blockedKeys: [], // Blacklist of blocked keys

      // === ERROR HANDLING ===
      errorFormatter: null, // Custom error formatter
      locale: 'en', // Localization for error messages

      // === ADVANCED OPTIONS ===
      nestedDelimiter: '.', // Delimiter for nested objects
      arrayDelimiter: ',', // Delimiter for array values
      enableDebug: false, // Enable debug mode

      // Merge user-provided options with defaults
      ...options,
    };

    // Extract special keys for easy access
    this.paginationKeys = Object.values(this.options.paginationFields);
    this.sortingKeys = Object.values(this.options.sortingFields);
    this.specialKeys = [...this.paginationKeys, ...this.sortingKeys];

    // Initialize schema-based configuration
    this._initializeSchema();
  }

  // === INITIALIZATION ===

  /**
   * Initialize schema-based configuration from the provided schema
   * Extracts defaults, enums, validation rules, etc.
   * @private
   */
  _initializeSchema() {
    if (!this.options.schema || typeof this.options.schema !== 'object') {
      return;
    }

    for (const [fieldName, fieldConfig] of Object.entries(this.options.schema)) {
      if (typeof fieldConfig !== 'object') continue;

      // Extract default values
      if (fieldConfig.default !== undefined) {
        this.options.defaultValues[fieldName] = fieldConfig.default;
      }

      // Extract enum values
      if (fieldConfig.enum && Array.isArray(fieldConfig.enum)) {
        this.options.enumFields[fieldName] = fieldConfig.enum;
      }

      // Extract min/max rules
      if (fieldConfig.min !== undefined || fieldConfig.max !== undefined) {
        this.options.minMaxRules[fieldName] = {
          min: fieldConfig.min,
          max: fieldConfig.max,
        };
      }

      // Extract custom validators
      if (fieldConfig.validate && typeof fieldConfig.validate === 'function') {
        this.options.customValidators[fieldName] = fieldConfig.validate;
      }

      // Extract async validators
      if (fieldConfig.asyncValidate && typeof fieldConfig.asyncValidate === 'function') {
        this.options.asyncValidators[fieldName] = fieldConfig.asyncValidate;
      }

      // Extract allowNull configuration
      if (fieldConfig.allowNull !== undefined) {
        this.options.allowNullFields[fieldName] = fieldConfig.allowNull;
      }

      // Extract invalid values configuration
      if (fieldConfig.invalid && Array.isArray(fieldConfig.invalid)) {
        this.options.invalidValues[fieldName] = fieldConfig.invalid;
      }
    }
  }

  // === UTILITY METHODS ===

  /**
   * Get the mapped field name for a query parameter
   * @param {string} key - Original query parameter name
   * @returns {string} Mapped field name
   */
  getMappedKey(key) {
    return this.options.keyMapping[key] || key;
  }

  /**
   * Get the original query parameter name for a mapped field
   * @param {string} mappedKey - Mapped field name
   * @returns {string} Original query parameter name
   */
  getOriginalKey(mappedKey) {
    return Object.keys(this.options.keyMapping).find((key) => this.options.keyMapping[key] === mappedKey) || mappedKey;
  }

  /**
   * Sanitize and process string values with selective key-based processing
   *
   * This method supports selective processing where specific string operations
   * can be applied only to certain field keys. If a selective key array is provided
   * (e.g., caseSensitiveKeys), it overrides the global setting for those specific keys.
   *
   * Example usage:
   * - caseSensitive: false, caseSensitiveKeys: ['name', 'email']
   *   → Only 'name' and 'email' fields will be converted to lowercase
   * - likeSanitization: true, likeSanitizationKeys: ['search', 'query']
   *   → Only 'search' and 'query' fields will have spaces converted to %
   *
   * @param {string} value - Input string value
   * @param {string} fieldName - Field name for selective processing
   * @returns {string} Processed string value
   */
  sanitizeString(value, fieldName = '') {
    if (typeof value !== 'string') return value;

    let sanitized = value;

    // Determine if selective processing should be applied
    const shouldTrim =
      this.options.trimStringsKeys.length > 0 ? this.options.trimStringsKeys.includes(fieldName) : this.options.trimStrings;

    const shouldSanitize =
      this.options.sanitizeStringsKeys.length > 0 ? this.options.sanitizeStringsKeys.includes(fieldName) : this.options.sanitizeStrings;

    const shouldLikeSanitize =
      this.options.likeSanitizationKeys.length > 0 ? this.options.likeSanitizationKeys.includes(fieldName) : this.options.likeSanitization;

    const shouldConvertCase =
      this.options.caseSensitiveKeys.length > 0 ? this.options.caseSensitiveKeys.includes(fieldName) : !this.options.caseSensitive;

    // Trim whitespace if enabled
    if (shouldTrim) {
      sanitized = sanitized.trim();
    }

    // Remove HTML tags if enabled
    if (shouldSanitize) {
      sanitized = sanitized.replace(/<[^>]*>/g, '');
    }

    // Convert multiple spaces to % for LIKE queries
    if (shouldLikeSanitize) {
      sanitized = sanitized.replace(/\s{2,}/g, '%');
    }

    // Convert to lowercase if case insensitive
    if (shouldConvertCase) {
      sanitized = sanitized.toLowerCase();
    }

    return sanitized;
  }

  /**
   * Parse array values from various formats with proper type casting
   * @param {*} value - Input value to parse as array
   * @param {string} fieldName - Field name for schema lookup
   * @param {Object} schemaConfig - Schema configuration for the field
   * @returns {Array} Parsed array with properly typed items
   */
  parseArray(value, fieldName = '', schemaConfig = {}) {
    // Return if already an array
    if (Array.isArray(value)) return value;

    // Get the item type from schema configuration
    const itemType = schemaConfig?.items?.type || schemaConfig?.type || 'string';

    // Handle string values
    if (typeof value === 'string') {
      try {
        // Try to parse as JSON array first
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
          // Cast each item to the correct type
          return parsed.map((item) => this.castArrayItem(item, itemType, fieldName));
        }
      } catch (e) {
        // Fall back to delimiter-separated values
        return value
          .split(this.options.arrayDelimiter)
          .map((item) => {
            const trimmed = item.trim();
            return trimmed !== '' ? this.castArrayItem(trimmed, itemType, fieldName) : null;
          })
          .filter((item) => item !== null);
      }
    }

    // Wrap single values in an array
    return [this.castArrayItem(value, itemType, fieldName)];
  }

  /**
   * Cast a single array item to the appropriate type
   * @param {*} item - Item to cast
   * @param {string} itemType - Expected type for the item
   * @param {string} fieldName - Field name for error reporting
   * @returns {*} Casted item
   * @private
   */
  castArrayItem(item, itemType, fieldName) {
    if (item === null || item === undefined) return item;

    // Create a temporary schema config for the item
    const itemSchemaConfig = { type: itemType };

    try {
      switch (itemType) {
        case 'number':
        case 'integer':
          // Handle empty strings
          if (typeof item === 'string' && item.trim() === '') {
            return this.options.skipEmptyValues ? undefined : 0;
          }

          // Strict number validation
          if (typeof item === 'string') {
            const trimmed = item.trim();
            if (!/^-?\d*\.?\d+$/.test(trimmed)) {
              this.addError(`${fieldName} array item must be a valid number, received: ${item}`);
              return item;
            }
          }

          const num = Number(item);
          if (isNaN(num)) {
            this.addError(`${fieldName} array item must be a valid number, received: ${item}`);
            return item;
          }

          return itemType === 'integer' ? Math.floor(num) : num;

        case 'boolean':
          if (typeof item === 'boolean') return item;
          if (typeof item === 'string') {
            const lower = item.toLowerCase();
            if (lower === 'true' || lower === '1') return true;
            if (lower === 'false' || lower === '0') return false;
          }

          this.addError(`${fieldName} array item must be a boolean (true/false/1/0), received: ${item}`);
          return item;

        case 'date':
          const date = this.parseDate(item);
          if (date === null) {
            this.addError(`${fieldName} array item must be a valid date, received: ${item}`);
          }
          return date;

        case 'string':
        default:
          return this.sanitizeString(item, fieldName);
      }
    } catch (error) {
      this.addError(`Array item casting error for ${fieldName}: ${error.message}`);
      return item;
    }
  }

  /**
   * Parse date values from various formats
   * @param {*} value - Input value to parse as date
   * @returns {Date|null} Parsed date or null if invalid
   */
  parseDate(value) {
    if (value instanceof Date) return value;
    if (value === null || value === undefined) return null;

    // Try different date formats
    const date = new Date(value);

    // Also try parsing as timestamp
    if (isNaN(date.getTime()) && !isNaN(value)) {
      const timestampDate = new Date(Number(value));
      if (!isNaN(timestampDate.getTime())) {
        return timestampDate;
      }
    }

    // Return null for invalid dates (error added in castValue)
    if (isNaN(date.getTime())) {
      return null;
    }

    return date;
  }

  /**
   * Create nested object structure from dot notation
   * @param {string} key - Dot notation key (e.g., 'user.profile.name')
   * @param {*} value - Value to assign to the nested property
   * @returns {Object} Nested object structure
   */
  parseNestedObject(key, value) {
    const parts = key.split(this.options.nestedDelimiter);
    if (parts.length === 1) return { [key]: value };

    const nested = {};
    let current = nested;

    // Build nested object structure
    for (let i = 0; i < parts.length - 1; i++) {
      current[parts[i]] = {};
      current = current[parts[i]];
    }

    // Assign value to the final property
    current[parts[parts.length - 1]] = value;
    return nested;
  }

  /**
   * Parse field operators from bracket notation
   * @param {string} key - Field key with operator (e.g., 'price[gte]')
   * @returns {Object} Field name and operator
   */
  parseOperator(key) {
    const match = key.match(/^([^[\]]+)\[([^[\]]+)\]$/);
    if (!match || !this.options.enableOperators) {
      return { field: key, operator: null };
    }

    const [, field, op] = match;
    const operator = this.options.operatorMap[op] || op;

    return { field, operator };
  }

  /**
   * Cast value to appropriate type (updated to handle operator objects)
   * @param {string} fieldName - Field name for error reporting
   * @param {*} value - Value to cast
   * @param {Object} schemaConfig - Schema configuration for the field
   * @returns {*} Casted value
   */
  castValue(fieldName, value, schemaConfig) {
    if (value === null || value === undefined) return value;

    // Handle operator objects
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      const castedObj = {};
      for (const [operator, opValue] of Object.entries(value)) {
        castedObj[operator] = this.castValue(`${fieldName}.${operator}`, opValue, schemaConfig);
      }
      return castedObj;
    }

    const type = schemaConfig?.type || 'string';

    try {
      switch (type) {
        case 'number':
        case 'integer':
          // Handle empty strings
          if (typeof value === 'string' && value.trim() === '') {
            return this.options.skipEmptyValues ? undefined : 0;
          }

          // Strict number validation
          if (typeof value === 'string') {
            const trimmed = value.trim();
            if (!/^-?\d*\.?\d+$/.test(trimmed)) {
              this.addError(`${fieldName} must be a valid number, received: ${value}`);
              return value;
            }
          }

          const num = Number(value);
          if (isNaN(num)) {
            this.addError(`${fieldName} must be a valid number, received: ${value}`);
            return value;
          }

          return type === 'integer' ? Math.floor(num) : num;

        case 'boolean':
          if (typeof value === 'boolean') return value;
          if (typeof value === 'string') {
            const lower = value.toLowerCase();
            if (lower === 'true' || lower === '1') return true;
            if (lower === 'false' || lower === '0') return false;
          }

          this.addError(`${fieldName} must be a boolean (true/false/1/0), received: ${value}`);
          return value;

        case 'date':
          const date = this.parseDate(value);
          if (date === null) {
            this.addError(`${fieldName} must be a valid date, received: ${value}`);
          }
          return date;

        case 'array':
          return this.parseArray(value, fieldName, schemaConfig);

        case 'object':
          if (typeof value === 'string') {
            try {
              return JSON.parse(value);
            } catch (e) {
              this.addError(`${fieldName} must be valid JSON, received: ${value}`);
              return value;
            }
          }
          return value;

        case 'string':
        default:
          // Try to parse JSON strings (e.g., '"value"' -> 'value')
          if (typeof value === 'string') {
            try {
              const parsed = JSON.parse(value);
              if (typeof parsed === 'string') {
                value = parsed;
              }
            } catch (e) {
              // Ignore parse errors, use original value
            }
          }
          return this.sanitizeString(value, fieldName);
      }
    } catch (error) {
      this.addError(`Type casting error for ${fieldName}: ${error.message}`);
      return value;
    }
  }

  // === DATABASE OPERATOR METHODS ===

  /**
   * Convert filter operators to MongoDB query format
   * @returns {Object} MongoDB query object
   */
  toMongoQuery() {
    const mongoQuery = {};

    for (const [field, value] of Object.entries(this.filters)) {
      if (typeof value === 'object' && value !== null) {
        // Handle operator objects (e.g., {gte: 10, lte: 100})
        const operators = {};
        for (const [op, opValue] of Object.entries(value)) {
          const mongoOp = this._getMongoOperator(op);
          operators[mongoOp] = opValue;
        }
        mongoQuery[field] = operators;
      } else {
        // Handle simple equality
        mongoQuery[field] = value;
      }
    }

    return mongoQuery;
  }

  /**
   * Convert filter operators to SQL WHERE clause
   * @returns {Object} SQL query object with where clause and parameters
   */
  toSQLWhere() {
    const conditions = [];
    const parameters = {};
    let paramIndex = 1;

    for (const [field, value] of Object.entries(this.filters)) {
      if (typeof value === 'object' && value !== null) {
        // Handle operator objects
        for (const [op, opValue] of Object.entries(value)) {
          const sqlOp = this._getSQLOperator(op);
          const paramName = `p${paramIndex++}`;

          if (op === 'in' || op === 'nin') {
            const placeholders = Array.isArray(opValue) ? opValue.map((_, i) => `:${paramName}_${i}`).join(', ') : `:${paramName}`;

            const condition = op === 'nin' ? `${field} NOT IN (${placeholders})` : `${field} IN (${placeholders})`;

            conditions.push(condition);

            if (Array.isArray(opValue)) {
              opValue.forEach((val, i) => {
                parameters[`${paramName}_${i}`] = val;
              });
            } else {
              parameters[paramName] = opValue;
            }
          } else {
            conditions.push(`${field} ${sqlOp} :${paramName}`);
            parameters[paramName] = opValue;
          }
        }
      } else {
        // Handle simple equality
        const paramName = `p${paramIndex++}`;
        conditions.push(`${field} = :${paramName}`);
        parameters[paramName] = value;
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    return {
      where: whereClause,
      parameters,
      conditions,
    };
  }

  /**
   * Convert to Sequelize/TypeORM where clause
   * @returns {Object} Object compatible with Sequelize/TypeORM
   */
  toORMWhere() {
    const where = {};

    for (const [field, value] of Object.entries(this.filters)) {
      if (typeof value === 'object' && value !== null) {
        // Handle operator objects
        const operators = {};
        for (const [op, opValue] of Object.entries(value)) {
          const ormOp = this._getORMOperator(op);
          operators[ormOp] = opValue;
        }
        where[field] = operators;
      } else {
        // Handle simple equality
        where[field] = value;
      }
    }

    return where;
  }

  /**
   * Get MongoDB operator equivalent
   * @param {string} op - Filter operator
   * @returns {string} MongoDB operator
   * @private
   */
  _getMongoOperator(op) {
    const operatorMap = {
      eq: '$eq',
      ne: '$ne',
      gt: '$gt',
      gte: '$gte',
      lt: '$lt',
      lte: '$lte',
      in: '$in',
      nin: '$nin',
      like: '$regex',
      ilike: '$regex',
    };
    return operatorMap[op] || '$eq';
  }

  /**
   * Get SQL operator equivalent
   * @param {string} op - Filter operator
   * @returns {string} SQL operator
   * @private
   */
  _getSQLOperator(op) {
    const operatorMap = {
      eq: '=',
      ne: '!=',
      gt: '>',
      gte: '>=',
      lt: '<',
      lte: '<=',
      in: 'IN',
      nin: 'NOT IN',
      like: 'LIKE',
      ilike: 'ILIKE',
    };
    return operatorMap[op] || '=';
  }

  /**
   * Get ORM operator equivalent
   * @param {string} op - Filter operator
   * @returns {string} ORM operator
   * @private
   */
  _getORMOperator(op) {
    const operatorMap = {
      eq: '$eq',
      ne: '$ne',
      gt: '$gt',
      gte: '$gte',
      lt: '$lt',
      lte: '$lte',
      in: '$in',
      nin: '$notIn',
      like: '$like',
      ilike: '$iLike',
    };
    return operatorMap[op] || '$eq';
  }

  // === VALIDATION METHODS ===
  /**
   * Validate a field against schema rules
   * @param {string} key - Field name
   * @param {*} value - Field value
   * @returns {boolean} Validation result
   */
  validateField(key, value) {
    // Skip validation for pagination and sorting fields
    if (this.specialKeys.includes(key)) {
      return true;
    }

    const schemaConfig = this.options.schema[key];

    // For nested objects, we need to validate each individual property
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return this.validateNestedObject(key, value);
    }

    // Reject unknown fields in strict mode
    if (!schemaConfig && this.options.strictValidation && this.options.rejectUnknownFields) {
      this.addError(`Unknown field: ${key} with value: ${JSON.stringify(value)}`);
      return false;
    }

    // Skip validation if no schema config
    if (!schemaConfig) {
      return true;
    }

    // Run all validation checks
    if (!this.validateType(key, value, schemaConfig)) return false;
    if (!this.validateEnum(key, value)) return false;
    if (!this.validateMinMax(key, value)) return false;
    if (!this.runCustomValidator(key, value)) return false;

    return true;
  }

  /**
   * Validate nested object against schema rules
   * @param {string} prefix - Object prefix (for nested objects)
   * @param {Object} obj - Object to validate
   * @returns {boolean} Validation result
   * @private
   */
  validateNestedObject(prefix, obj) {
    let isValid = true;

    for (const [key, value] of Object.entries(obj)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;

      // Skip validation for sorting fields within nested objects
      if (this.sortingKeys.includes(key)) {
        continue;
      }

      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        // Recursively validate nested objects
        if (!this.validateNestedObject(fullKey, value)) {
          isValid = false;
        }
      } else {
        // Validate individual properties
        if (!this.validateSingleField(fullKey, value)) {
          isValid = false;
        }
      }
    }

    return isValid;
  }

  /**
   * Validate individual operator value
   * @param {string} field - Field name
   * @param {string} operator - Operator name
   * @param {*} value - Operator value
   * @param {Object} schemaConfig - Schema configuration
   * @returns {boolean} Validation result
   */
  validateOperatorValue(field, operator, value, schemaConfig) {
    const type = schemaConfig?.type || 'string';

    // Skip validation for operator values that are objects/arrays (they're handled separately)
    if (typeof value === 'object' && value !== null) {
      return true;
    }

    let isValid = true;

    switch (type) {
      case 'number':
      case 'integer':
        isValid = typeof value === 'number' && !isNaN(value);
        if (!isValid) {
          this.addError(`${field}.${operator} must be a valid number, received: ${value}`);
        }
        break;

      case 'boolean':
        isValid = typeof value === 'boolean' || (typeof value === 'string' && ['true', 'false', '1', '0'].includes(value.toLowerCase()));
        if (!isValid) {
          this.addError(`${field}.${operator} must be a boolean, received: ${value}`);
        }
        break;

      case 'string':
        isValid = typeof value === 'string';
        if (!isValid) {
          this.addError(`${field}.${operator} must be a string, received: ${value}`);
        }
        break;

      case 'date':
        isValid = value instanceof Date && !isNaN(value.getTime());
        if (!isValid && typeof value === 'string') {
          const date = new Date(value);
          isValid = !isNaN(date.getTime());
        }
        if (!isValid) {
          this.addError(`${field}.${operator} must be a valid date, received: ${value}`);
        }
        break;

      default:
        isValid = true;
    }

    // Validate min/max constraints for numbers
    if (isValid && (type === 'number' || type === 'integer') && typeof value === 'number') {
      const rules = this.options.minMaxRules[field];
      if (rules) {
        if (rules.min !== undefined && value < rules.min) {
          this.addError(`${field}.${operator} must be at least ${rules.min}`);
          isValid = false;
        }
        if (rules.max !== undefined && value > rules.max) {
          this.addError(`${field}.${operator} must be at most ${rules.max}`);
          isValid = false;
        }
      }
    }

    // Validate enum values (skip if value is null and allowNull is true)
    if (isValid && !(value === null && this.options.allowNullFields[field])) {
      const allowedValues = this.options.enumFields[field];
      if (allowedValues && Array.isArray(allowedValues) && !allowedValues.includes(value)) {
        this.addError(`${field}.${operator} must be one of: ${allowedValues.join(', ')}`);
        isValid = false;
      }
    }

    return isValid;
  }

  /**
   * Validate operator object fields (UPDATED)
   * @param {string} key - Field name
   * @param {Object} operatorObj - Operator object (e.g., {gte: 100, lte: 500})
   * @returns {boolean} Validation result
   */
  validateOperatorObject(key, operatorObj) {
    const schemaConfig = this.options.schema[key];
    if (!schemaConfig) {
      // If no schema config, check if we should reject unknown fields
      if (this.options.strictValidation && this.options.rejectUnknownFields) {
        this.addError(`Unknown field: ${key} with operator syntax`);
        return false;
      }
      return true;
    }

    let isValid = true;

    for (const [operator, value] of Object.entries(operatorObj)) {
      // Validate each operator value against the field's schema type
      if (!this.validateOperatorValue(key, operator, value, schemaConfig)) {
        isValid = false;
      }
    }

    return isValid;
  }

  /**
   * Validate a single field against schema rules (UPDATED)
   * @param {string} key - Field name
   * @param {*} value - Field value
   * @returns {boolean} Validation result
   * @private
   */
  validateSingleField(key, value) {
    const schemaConfig = this.options.schema[key];

    // Skip validation for sorting fields
    if (this.sortingKeys.includes(key)) {
      return true;
    }

    // Skip validation for operator objects (they're handled in validateOperatorObject)
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      // Check if this is an operator object (has operator keys)
      const isOperatorObject = Object.keys(value).some(
        (op) => Object.keys(this.options.operatorMap).includes(op) || Object.values(this.options.operatorMap).includes(op)
      );

      if (isOperatorObject) {
        return this.validateOperatorObject(key, value);
      }
    }

    // Reject unknown fields in strict mode
    if (!schemaConfig && this.options.strictValidation && this.options.rejectUnknownFields) {
      this.addError(`Unknown field: ${key} with value: ${JSON.stringify(value)}`);
      return false;
    }

    // Skip validation if no schema config
    if (!schemaConfig) {
      return true;
    }

    // Run all validation checks
    if (!this.validateType(key, value, schemaConfig)) return false;
    if (!this.validateEnum(key, value)) return false;
    if (!this.validateMinMax(key, value)) return false;
    if (!this.validateInvalid(key, value)) return false;
    if (!this.runCustomValidator(key, value)) return false;

    return true;
  }

  /**
   * Validate against enum values
   * @param {string} key - Field name
   * @param {*} value - Field value
   * @returns {boolean} Validation result
   */
  validateEnum(key, value) {
    // If value is null and allowNull is true, skip enum validation
    if (value === null && this.options.allowNullFields[key]) {
      return true;
    }

    const allowedValues = this.options.enumFields[key];
    if (!allowedValues || !Array.isArray(allowedValues)) return true;

    const isValid = Array.isArray(value) ? value.every((v) => allowedValues.includes(v)) : allowedValues.includes(value);

    if (!isValid) {
      this.addError(`${key} must be one of: ${allowedValues.join(', ')}`);
      return false;
    }

    return true;
  }

  /**
   * Validate min/max constraints
   * @param {string} key - Field name
   * @param {*} value - Field value
   * @returns {boolean} Validation result
   */
  validateMinMax(key, value) {
    const rules = this.options.minMaxRules[key];
    if (!rules || typeof value !== 'number') return true;

    if (rules.min !== undefined && value < rules.min) {
      this.addError(`${key} must be at least ${rules.min}`);
      return false;
    }

    if (rules.max !== undefined && value > rules.max) {
      this.addError(`${key} must be at most ${rules.max}`);
      return false;
    }

    return true;
  }

  /**
   * Validate against invalid values (including field references)
   * @param {string} key - Field name
   * @param {*} value - Field value
   * @returns {boolean} Validation result
   */
  validateInvalid(key, value) {
    const invalidList = this.options.invalidValues[key];
    if (!invalidList || !Array.isArray(invalidList)) return true;

    // Helper to normalize strings by attempting JSON parse
    const normalizeString = (str) => {
      if (typeof str !== 'string') return str;

      // Try JSON.parse if the string looks JSON-encoded
      if ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
        try {
          const parsed = JSON.parse(str.replace(/^'|'$/g, '"'));
          if (typeof parsed === 'string') return parsed;
        } catch (e) {
          // fall through to manual cleanup
        }
      }

      // Clean up strings that are just quotes: '' or "" or """"
      const withoutQuotes = str.replace(/^['"]+|['"]+$/g, '');

      return withoutQuotes;
    };

    for (const invalid of invalidList) {
      let checkValue = invalid;

      // Handle field references (e.g., ':slug')
      if (typeof invalid === 'string' && invalid.startsWith(':')) {
        const refField = invalid.substring(1);
        if (refField === key) {
          // Self-reference, treat as literal
          checkValue = invalid;
        } else {
          // Get value from raw filter data or processed filters
          checkValue = (this._rawFilterData && this._rawFilterData[refField]) || this.filters[refField];
        }
      }

      // Normalize both values for comparison
      const normalizedValue = normalizeString(value);
      const normalizedCheckValue = normalizeString(checkValue);

      // Check if value matches the invalid value
      if (normalizedValue === normalizedCheckValue) {
        this.addError(`${key} cannot be ${invalid}`);
        return false;
      }
    }

    return true;
  }

  /**
   * Validate value type against schema (updated to handle operator objects)
   * @param {string} key - Field name
   * @param {*} value - Field value
   * @param {Object} schemaConfig - Schema configuration
   * @returns {boolean} Validation result
   */
  validateType(key, value, schemaConfig) {
    if (!schemaConfig || !schemaConfig.type) return true;

    // Allow null values if allowNull is true
    if (value === null && this.options.allowNullFields[key]) {
      return true;
    }

    // Skip type validation for operator objects (they're handled in validateOperatorObject)
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return true;
    }

    const type = schemaConfig.type;
    let isValid = true;

    switch (type) {
      case 'number':
      case 'integer':
        isValid = typeof value === 'number' && !isNaN(value);
        if (!isValid && typeof value === 'string') {
          const num = Number(value);
          isValid = !isNaN(num);
        }
        break;
      case 'boolean':
        isValid = typeof value === 'boolean' || (typeof value === 'string' && ['true', 'false', '1', '0'].includes(value.toLowerCase()));
        break;
      case 'date':
        isValid = value instanceof Date && !isNaN(value.getTime());
        if (!isValid && typeof value === 'string') {
          const date = new Date(value);
          isValid = !isNaN(date.getTime());
        }
        break;
      case 'array':
        isValid = Array.isArray(value);
        break;
      case 'object':
        isValid = typeof value === 'object' && !Array.isArray(value) && value !== null;
        break;
      case 'string':
        isValid = typeof value === 'string';
        break;
      default:
        isValid = true;
    }

    if (!isValid) {
      this.addError(`${key} must be of type ${type}`);
      return false;
    }

    return true;
  }

  /**
   * Run custom validation function
   * @param {string} key - Field name
   * @param {*} value - Field value
   * @returns {boolean} Validation result
   */
  runCustomValidator(key, value) {
    const validator = this.options.customValidators[key];
    if (!validator || typeof validator !== 'function') return true;

    try {
      const result = validator(value, key, this.filters);
      if (result === false) {
        this.addError(`${key} failed custom validation`);
        return false;
      }
      if (typeof result === 'string') {
        this.addError(result);
        return false;
      }
    } catch (error) {
      this.addError(`${key} validation error: ${error.message}`);
      return false;
    }

    return true;
  }

  /**
   * Run async validation function
   * @param {string} key - Field name
   * @param {*} value - Field value
   * @returns {Promise<boolean>} Validation result
   */
  async runAsyncValidator(key, value) {
    const validator = this.options.asyncValidators[key];
    if (!validator || typeof validator !== 'function') return true;

    try {
      const result = await validator(value, key, this.filters);
      if (result === false) {
        this.addError(`${key} failed async validation`);
        return false;
      }
      if (typeof result === 'string') {
        this.addError(result);
        return false;
      }
    } catch (error) {
      this.addError(`${key} async validation error: ${error.message}`);
      return false;
    }

    return true;
  }

  // === ERROR MANAGEMENT ===

  /**
   * Add error message to errors collection
   * @param {string} message - Error message
   */
  addError(message) {
    const formattedMessage = this.options.errorFormatter ? this.options.errorFormatter(message, this.options.locale) : message;

    this.errors.push(formattedMessage);
  }

  /**
   * Get all validation errors
   * @returns {Array} Array of error messages
   */
  getErrors() {
    return this.errors;
  }

  /**
   * Check if there are any validation errors
   * @returns {boolean} True if errors exist
   */
  hasErrors() {
    return this.errors.length > 0;
  }

  /**
   * Clear all validation errors
   * @returns {FilterEngine} Current instance for chaining
   */
  clearErrors() {
    this.errors = [];
    return this;
  }

  // === PROCESSING METHODS ===

  /**
   * Apply security filters (allowed/blocked keys)
   * @returns {FilterEngine} Current instance for chaining
   */
  applySecurityFilters() {
    // Remove blocked keys
    if (this.options.blockedKeys.length > 0) {
      const blockedSet = new Set(this.options.blockedKeys);
      for (const key of Object.keys(this.filters)) {
        if (blockedSet.has(key)) {
          delete this.filters[key];
        }
      }
    }

    // Filter to only allowed keys
    if (this.options.allowedKeys && Array.isArray(this.options.allowedKeys)) {
      const allowedSet = new Set(this.options.allowedKeys.map((k) => this.getMappedKey(k)));
      this.filters = Object.entries(this.filters)
        .filter(([key]) => allowedSet.has(key))
        .reduce((obj, [key, value]) => {
          obj[key] = value;
          return obj;
        }, {});
    }

    return this;
  }

  /**
   * Apply default values for missing fields
   * @returns {FilterEngine} Current instance for chaining
   */
  applyDefaults() {
    for (const [key, defaultValue] of Object.entries(this.options.defaultValues)) {
      const mappedKey = this.getMappedKey(key);
      const currentValue = this.filters[mappedKey];

      if (
        !(mappedKey in this.filters) ||
        (this.options.applyDefaultsForUndefined && currentValue === undefined) ||
        (this.options.applyDefaultsForNull && currentValue === null)
      ) {
        this.filters[mappedKey] = typeof defaultValue === 'function' ? defaultValue() : defaultValue;
      }
    }
    return this;
  }

  /**
   * Apply custom value transformers
   * @returns {FilterEngine} Current instance for chaining
   */
  applyTransformers() {
    for (const [key, transformer] of Object.entries(this.options.transformers)) {
      if (key in this.filters && typeof transformer === 'function') {
        try {
          this.filters[key] = transformer(this.filters[key], key, this.filters);
        } catch (error) {
          this.addError(`Transformer error for ${key}: ${error.message}`);
        }
      }
    }
    return this;
  }

  /**
   * Process pagination parameters
   * @returns {FilterEngine} Current instance for chaining
   */
  processPagination() {
    if (!this.options.enablePagination) {
      this.pagination = {};
      return this;
    }

    const { page: pageKey, limit: limitKey, offset: offsetKey } = this.options.paginationFields;
    const { page: defaultPage, limit: defaultLimit, maxLimit } = this.options.defaultPagination;

    // Parse pagination values
    let page = this._paginationData[pageKey];
    let limit = this._paginationData[limitKey];
    let offset = this._paginationData[offsetKey];

    // Helper function to validate and parse integers
    const parseStrictInteger = (value, fieldName, defaultValue, minValue = 1) => {
      if (value === undefined || value === null || value === '') {
        return defaultValue;
      }

      // Validate integer format
      if (typeof value === 'string' && !/^-?\d+$/.test(value.trim())) {
        this.addError(`${fieldName} must be a valid integer, received: ${value}`);
        return defaultValue;
      }

      const parsed = parseInt(value, 10);
      if (isNaN(parsed)) {
        this.addError(`${fieldName} must be a valid integer, received: ${value}`);
        return defaultValue;
      }

      if (parsed < minValue) {
        this.addError(`${fieldName} must be at least ${minValue}, received: ${value}`);
        return defaultValue;
      }

      return parsed;
    };

    // Validate and parse page
    page = parseStrictInteger(page, 'Page', defaultPage, 0);

    // Validate and parse limit
    const parsedLimit = parseStrictInteger(limit, 'Limit', defaultLimit, 0);
    limit = Math.min(parsedLimit, maxLimit);
    if (parsedLimit > maxLimit) {
      this.addError(`Limit cannot exceed ${maxLimit}, received: ${limit}`);
    }

    // Validate and parse offset
    if (offset !== undefined && offset !== null && offset !== '') {
      if (typeof offset === 'string' && !/^-?\d+$/.test(offset.trim())) {
        this.addError(`Offset must be a valid integer, received: ${offset}`);
        offset = (page - 1) * limit;
      } else {
        const parsedOffset = parseInt(offset, 10);
        if (isNaN(parsedOffset)) {
          this.addError(`Offset must be a valid integer, received: ${offset}`);
          offset = (page - 1) * limit;
        } else if (parsedOffset < 0) {
          this.addError(`Offset must be non-negative, received: ${offset}`);
          offset = (page - 1) * limit;
        } else {
          offset = parsedOffset;
        }
      }
    } else {
      offset = (page - 1) * limit;
    }

    this.pagination = {
      page: Math.max(0, page),
      limit: Math.max(0, limit),
      offset: Math.max(0, offset),
    };

    return this;
  }

  /**
   * Process sorting parameters
   * @returns {FilterEngine} Current instance for chaining
   */
  processSorting() {
    if (!this.options.enableSorting) {
      this.sorting = {};
      return this;
    }

    const { sort: sortKey, order: orderKey, sortBy: sortByKey } = this.options.sortingFields;

    // Use extracted sorting data
    const sort = this._sortingData[sortKey] || this._sortingData[sortByKey];
    const order = this._sortingData[orderKey];

    this.sorting = { fields: [] };

    if (sort) {
      let sortFields = [];

      // Parse sort fields from various formats
      if (Array.isArray(sort)) {
        sortFields = sort;
      } else if (typeof sort === 'string') {
        sortFields = sort.split(/[, ]+/).filter(Boolean);
      } else {
        sortFields = [String(sort)];
      }

      // Parse order values
      let orderValues = [];
      if (order) {
        if (Array.isArray(order)) {
          orderValues = order;
        } else if (typeof order === 'string') {
          orderValues = order.split(/[, ]+/).filter(Boolean);
        } else {
          orderValues = [String(order)];
        }
      }

      // Process each sort field
      this.sorting.fields = sortFields.map((field, index) => {
        const isDesc = field.startsWith('-');
        const fieldName = isDesc ? field.substring(1) : field;

        // Determine the order for this field
        let fieldOrder;

        if (isDesc) {
          fieldOrder = 'desc';
        } else if (index < orderValues.length) {
          fieldOrder = orderValues[index].toLowerCase();
          if (fieldOrder !== 'asc' && fieldOrder !== 'desc') {
            fieldOrder = 'asc';
          }
        } else if (orderValues.length === 1 && sortFields.length > 1) {
          fieldOrder = orderValues[0].toLowerCase();
          if (fieldOrder !== 'asc' && fieldOrder !== 'desc') {
            fieldOrder = 'asc';
          }
        } else {
          fieldOrder = 'asc';
        }

        return {
          field: fieldName,
          order: fieldOrder,
        };
      });
    }

    return this;
  }

  /**
   * Parse and process query parameters (FIXED VERSION)
   * @returns {FilterEngine} Current instance for chaining
   */
  parseQuery() {
    const processedFilters = {};
    const operators = {};

    // Extract pagination, sorting, and filter data
    const paginationData = {};
    const sortingData = {};
    const filterData = {};

    // Separate query parameters
    for (const [rawKey, rawValue] of Object.entries(this.query)) {
      const mappedKey = this.getMappedKey(rawKey);
      const schemaConfig = this.options.schema[mappedKey];

      // Skip empty values unless the field has validation rules that might reject them
      const hasValidationRules =
        schemaConfig &&
        (schemaConfig.invalid ||
          schemaConfig.enum ||
          schemaConfig.min !== undefined ||
          schemaConfig.max !== undefined ||
          schemaConfig.validate ||
          schemaConfig.asyncValidate);
      if (this.options.skipEmptyValues && (rawValue === '' || rawValue === null || rawValue === undefined) && !hasValidationRules) {
        continue;
      }

      // Check if this is a pagination field (check against original keys, not mapped keys)
      if (this.options.enablePagination && this.paginationKeys.includes(rawKey)) {
        paginationData[rawKey] = rawValue;
        continue;
      }

      // Check if this is a sorting field (check against original keys, not mapped keys)
      if (this.options.enableSorting && this.sortingKeys.includes(rawKey)) {
        sortingData[rawKey] = rawValue;
        continue;
      }

      // Otherwise, it's a regular filter field
      filterData[rawKey] = rawValue;
    }

    // Store raw filter data for validation references
    this._rawFilterData = { ...filterData };

    // Process regular filter data
    for (const [rawKey, rawValue] of Object.entries(filterData)) {
      const mappedKey = this.getMappedKey(rawKey);
      const { field, operator } = this.parseOperator(mappedKey);
      const schemaConfig = this.options.schema[field];

      let value = this.castValue(field, rawValue, schemaConfig);

      // Handle operator syntax (e.g., price[gte]=100)
      if (operator) {
        if (!operators[field]) operators[field] = {};

        // Cast the operator value using the field's schema
        const castedValue = this.castValue(`${field}.${operator}`, rawValue, schemaConfig);
        operators[field][operator] = castedValue;

        // Skip validation for individual operator values (they'll be validated as a group)
        continue;
      }

      // Validate the field (for non-operator values)
      if (!this.validateSingleField(field, value)) {
        continue;
      }

      // Handle nested objects
      if (this.options.parseNestedObjects && field.includes(this.options.nestedDelimiter)) {
        const nestedObj = this.parseNestedObject(field, value);
        this.mergeNestedObjects(processedFilters, nestedObj);
      } else {
        processedFilters[field] = value;
      }
    }

    // Merge operators into main filters
    for (const [field, ops] of Object.entries(operators)) {
      if (Object.keys(ops).length > 0) {
        if (processedFilters[field] && typeof processedFilters[field] === 'object') {
          Object.assign(processedFilters[field], ops);
        } else {
          processedFilters[field] = ops;
        }

        // Validate the operator object as a whole
        this.validateOperatorObject(field, ops);
      }
    }

    // Store pagination and sorting data
    this._paginationData = paginationData;
    this._sortingData = sortingData;
    this.filters = processedFilters;

    // Check required fields
    if (Array.isArray(this.options.requiredFields)) {
      for (const requiredField of this.options.requiredFields) {
        if (!(requiredField in this.query)) {
          this.addError(`${requiredField} is required`);
        }
      }
    }

    // Clean up temporary data
    delete this._rawFilterData;

    return this;
  }

  /**
   * Merge nested objects into the main filters object
   * @param {Object} target - Target object to merge into
   * @param {Object} source - Source object to merge from
   * @private
   */
  mergeNestedObjects(target, source) {
    for (const [key, value] of Object.entries(source)) {
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        // If both target and source have objects at this key, merge them
        if (target[key] && typeof target[key] === 'object' && !Array.isArray(target[key])) {
          this.mergeNestedObjects(target[key], value);
        } else {
          // Otherwise, set the value
          target[key] = value;
        }
      } else {
        // For non-object values, just set them
        target[key] = value;
      }
    }
  }

  /**
   * Run synchronous validation on all fields
   * @returns {FilterEngine} Current instance for chaining
   */
  validateSync() {
    for (const [key, value] of Object.entries(this.filters)) {
      this.validateField(key, value);
    }
    return this;
  }

  /**
   * Run asynchronous validation on all fields
   * @returns {Promise<FilterEngine>} Current instance for chaining
   */
  async validateAsync() {
    const validationPromises = [];

    for (const [key, value] of Object.entries(this.filters)) {
      if (this.options.asyncValidators[key]) {
        validationPromises.push(this.runAsyncValidator(key, value));
      }
    }

    await Promise.all(validationPromises);
    return this;
  }

  // === BUILD METHODS ===

  /**
   * Build the final filter object (synchronous)
   * @returns {Object} Processed filters, pagination, and sorting
   * @throws {Error} If validation fails
   */
  build() {
    this.parseQuery().applyDefaults().applyTransformers().applySecurityFilters().processPagination().processSorting().validateSync();

    // Clean up temporary data
    delete this._paginationData;
    delete this._sortingData;

    if (this.hasErrors()) {
      throw new Error(`Filter validation failed: ${this.errors.join(', ')}`);
    }

    const result = {
      filters: this.filters,
    };

    // Only include pagination and sorting if enabled
    if (this.options.enablePagination) {
      result.pagination = this.pagination;
    }

    if (this.options.enableSorting) {
      result.sorting = this.sorting;
    }

    return result;
  }

  /**
   * Build the final filter object (asynchronous)
   * @returns {Promise<Object>} Processed filters, pagination and sorting
   * @throws {Error} If validation fails
   */
  async buildAsync() {
    this.clearErrors();

    this.parseQuery().applyDefaults().applyTransformers().applySecurityFilters().processPagination().processSorting().validateSync();

    // Clean up temporary data
    delete this._paginationData;
    delete this._sortingData;

    await this.validateAsync();

    if (this.hasErrors()) {
      throw new Error(`Filter validation failed: ${this.errors.join(', ')}`);
    }

    const result = {
      filters: this.filters,
    };

    // Only include pagination and sorting if enabled
    if (this.options.enablePagination) {
      result.pagination = this.pagination;
    }

    if (this.options.enableSorting) {
      result.sorting = this.sorting;
    }

    return result;
  }

  /**
   * Build the final filter object without throwing errors
   * @returns {Object} Result object with success status and data/errors
   */
  safeBuild() {
    try {
      const result = this.build();
      return {
        success: true,
        data: result,
        errors: [],
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        errors: this.errors,
      };
    }
  }

  /**
   * Build the final filter object asynchronously without throwing errors
   * @returns {Promise<Object>} Result object with success status and data/errors
   */
  async safeBuildAsync() {
    try {
      const result = await this.buildAsync();
      return {
        success: true,
        data: result,
        errors: [],
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        errors: this.errors,
      };
    }
  }

  /**
   * Build complete MongoDB find query
   * @returns {Object} MongoDB find query with filters, pagination, and sorting
   */
  buildMongoQuery() {
    const query = {
      filter: this.toMongoQuery(),
    };

    if (this.options.enablePagination) {
      query.options = {
        skip: this.pagination.offset,
        limit: this.pagination.limit,
      };
    }

    if (this.options.enableSorting && this.sorting.fields.length > 0) {
      query.options = query.options || {};
      query.options.sort = this.sorting.fields.reduce((sortObj, field) => {
        sortObj[field.field] = field.order === 'desc' ? -1 : 1;
        return sortObj;
      }, {});
    }

    return query;
  }

  /**
   * Build complete SQL SELECT query
   * @param {string} tableName - Name of the table
   * @returns {Object} SQL query object
   */
  buildSQLQuery(tableName) {
    const where = this.toSQLWhere();
    const query = {
      sql: `SELECT * FROM ${tableName} ${where.where}`.trim(),
      parameters: where.parameters,
    };

    if (this.options.enableSorting && this.sorting.fields.length > 0) {
      const orderBy = this.sorting.fields.map((field) => `${field.field} ${field.order.toUpperCase()}`).join(', ');
      query.sql += ` ORDER BY ${orderBy}`;
    }

    if (this.options.enablePagination) {
      if (this.pagination.limit !== undefined) {
        query.sql += ` LIMIT ${this.pagination.limit}`;
      }
      if (this.pagination.offset !== undefined && this.pagination.offset > 0) {
        query.sql += ` OFFSET ${this.pagination.offset}`;
      }
    }

    return query;
  }

  /**
   * Build complete ORM find query
   * @returns {Object} ORM find options
   */
  buildORMQuery() {
    const options = {
      where: this.toORMWhere(),
    };

    if (this.options.enablePagination) {
      options.skip = this.pagination.offset;
      options.take = this.pagination.limit;
    }

    if (this.options.enableSorting && this.sorting.fields.length > 0) {
      options.order = this.sorting.fields.map((field) => ({
        [field.field]: field.order.toUpperCase(),
      }));
    }

    return options;
  }

  // === HELPER METHODS ===

  /**
   * Get pagination information
   * @returns {Object} Pagination object
   */
  getPagination() {
    return this.pagination;
  }

  /**
   * Get sorting information
   * @returns {Object} Sorting object
   */
  getSorting() {
    return this.sorting;
  }

  /**
   * Get processed filters
   * @returns {Object} Filters object
   */
  getFilters() {
    return this.filters;
  }

  /**
   * Print debug information to console
   * @returns {FilterEngine} Current instance for chaining
   */
  debug() {
    logger.debug('FilterEngine Debug:', {
      originalQuery: this.query,
      processedFilters: this.filters,
      pagination: this.pagination,
      sorting: this.sorting,
      errors: this.errors,
    });
    return this;
  }

  // === STATIC METHODS ===

  /**
   * Create a new FilterEngine instance
   * @param {Object} query - Query parameters
   * @param {Object} options - Configuration options
   * @returns {FilterEngine} New FilterEngine instance
   */
  static create(query, options) {
    return new FilterEngine(query, options);
  }

  /**
   * Create a Joi schema from field configuration
   * @param {Object} fields - Field configuration
   * @returns {Object} Joi schema object
   */
  static createJoiSchema(fields) {
    const schema = {};

    for (const [fieldName, config] of Object.entries(fields)) {
      let joiField;

      switch (config.type) {
        case 'string':
          joiField = Joi.string();
          if (config.min) joiField = joiField.min(config.min);
          if (config.max) joiField = joiField.max(config.max);
          if (config.pattern) joiField = joiField.pattern(config.pattern);
          break;
        case 'number':
        case 'integer':
          joiField = config.type === 'integer' ? Joi.number().integer() : Joi.number();
          if (config.min !== undefined) joiField = joiField.min(config.min);
          if (config.max !== undefined) joiField = joiField.max(config.max);
          break;
        case 'boolean':
          joiField = Joi.boolean();
          break;
        case 'date':
          joiField = Joi.date();
          break;
        case 'array':
          joiField = Joi.array();
          if (config.items) joiField = joiField.items(config.items);
          break;
        case 'email':
          joiField = Joi.string().email();
          break;
        case 'uuid':
          joiField = Joi.string().uuid();
          break;
        default:
          joiField = Joi.any();
      }

      if (config.required) {
        joiField = joiField.required();
      } else {
        joiField = joiField.optional();
      }

      if (config.enum && Array.isArray(config.enum)) {
        joiField = joiField.valid(...config.enum);
      }

      schema[fieldName] = joiField;
    }

    return schema;
  }
}

module.exports = FilterEngine;
