/**
 * Interface Converter
 * Converts original interface definitions to the format needed by the generic validator
 */

const {
  IBaseResponse,
  IPaginationInfo,
  IUser,
  IMailRequest,
  IDatabaseQuery,
  IFilterBuilderOptions,
  IJwtPayload,
  IValidationError,
  IApiResponse,
  IFileUpload,
  ITerm,
  ITermType,
  IAnalyticsData,
  ISendResetLinkRequest,
} = require('./interfaces');

/**
 * Converts a constructor function to a string type
 * @param {Function} constructor - The constructor function
 * @returns {string} - The string representation of the type
 */
const convertConstructorToString = (constructor) => {
  if (constructor === Number) return 'number';
  if (constructor === String) return 'string';
  if (constructor === Boolean) return 'boolean';
  if (constructor === Object) return 'object';
  if (constructor === Array) return 'array';
  if (constructor === Function) return 'function';
  return 'unknown';
};

/**
 * Converts a union type (e.g., Number | null) to string format
 * @param {any} value - The value from the original interface
 * @returns {string} - The string representation
 */
const convertUnionType = (value) => {
  if (value === null) return 'null';
  if (typeof value === 'function') return convertConstructorToString(value);
  if (typeof value === 'string' && value.includes('|')) {
    // Handle cases like "String | null" - convert to lowercase
    return value.toLowerCase().replace(/\s+/g, ' ').trim();
  }
  return convertConstructorToString(value);
};

/**
 * Converts an interface object to the format needed by the generic validator
 * @param {Object} interfaceObj - The original interface object
 * @returns {Object} - The converted interface object
 */
const convertInterface = (interfaceObj) => {
  const converted = {};

  for (const [key, value] of Object.entries(interfaceObj)) {
    if (value === null) {
      converted[key] = 'null';
    } else if (typeof value === 'function') {
      converted[key] = convertConstructorToString(value);
    } else if (typeof value === 'object' && value !== null) {
      // Handle nested objects like dateRange: { start: String, end: String }
      converted[key] = convertInterface(value);
    } else {
      converted[key] = convertUnionType(value);
    }
  }

  return converted;
};

/**
 * Enhanced interfaces converted from the original interface definitions
 * This eliminates the need to redefine interfaces manually
 */
const EnhancedInterfaces = {
  IBaseResponse: convertInterface(IBaseResponse),
  IPaginationInfo: convertInterface(IPaginationInfo),
  IUser: convertInterface(IUser),
  IMailRequest: convertInterface(IMailRequest),
  IDatabaseQuery: convertInterface(IDatabaseQuery),
  IFilterBuilderOptions: convertInterface(IFilterBuilderOptions),
  IJwtPayload: convertInterface(IJwtPayload),
  IValidationError: convertInterface(IValidationError),
  IApiResponse: convertInterface(IApiResponse),
  IFileUpload: convertInterface(IFileUpload),
  ITerm: convertInterface(ITerm),
  ITermType: convertInterface(ITermType),
  IAnalyticsData: convertInterface(IAnalyticsData),
  ISendResetLinkRequest: convertInterface(ISendResetLinkRequest),
};

module.exports = {
  convertInterface,
  convertConstructorToString,
  convertUnionType,
  EnhancedInterfaces,
};
