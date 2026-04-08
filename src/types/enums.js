/**
 * Enums for the application
 * Centralized constants and status codes
 */

/**
 * HTTP Status Codes Enum
 */
const HttpStatus = {
  SUCCESS: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  NO_CHANGE: 304,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
};

/**
 * Response Message Codes Enum
 */
const MessageCode = {
  // Success codes
  SUCCESS: 'SUCCESS',
  MAIL_SENT: 'MAIL_SENT',
  EMPTY_RESPONSE: 'EMPTY_RESPONSE',

  // Error codes
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',

  // Authentication errors
  INVALID_TOKEN: 'INVALID_TOKEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',

  // Data errors
  NO_DATA: 'NO_DATA',
  UNPROCESSABLE_ENTITY: 'UNPROCESSABLE_ENTITY',
  DUPLICATE_ERROR: 'DUPLICATE_ERROR',
  INSERT_ERROR: 'INSERT_ERROR',
  UPDATE_ERROR: 'UPDATE_ERROR',
  DELETE_ERROR: 'DELETE_ERROR',

  // Mail errors
  EMAIL_NOT_FOUND: 'EMAIL_NOT_FOUND',
  SUBJECT_NOT_FOUND: 'SUBJECT_NOT_FOUND',
  IS_TPL_REQUIRED_NOT_FOUND: 'IS_TPL_REQUIRED_NOT_FOUND',
  HTML_NOT_FOUND: 'HTML_NOT_FOUND',
  TEMPLATE_PATH_NOT_FOUND: 'TEMPLATE_PATH_NOT_FOUND',
  MAIL_NOT_SENT: 'MAIL_NOT_SENT',

  // Validation errors
  INVALID_ERROR: 'INVALID_ERROR',
  INVALID_PHONE: 'INVALID_PHONE',
  INVALID_EMAIL: 'INVALID_EMAIL',
  INVALID_URL: 'INVALID_URL',
  INVALID_CORPORATE_EMAIL: 'INVALID_CORPORATE_EMAIL',
};

/**
 * User Status Enum
 */
const UserStatus = {
  INACTIVE: 0,
  ACTIVE: 1,
  PENDING: 2,
  SUSPENDED: 3,
};

/**/

/**
 * Valid Sources Enum
 */
const ValidSource = {
  ANDROID: 'android',
  IOS: 'ios',
  WEB: 'web',
};

/**
 * File Upload Types Enum
 */
const FileUploadType = {
  IMAGE_JPEG: 'image/jpeg',
  IMAGE_JPG: 'image/jpg',
  IMAGE_PNG: 'image/png',
  IMAGE_WEBP: 'image/webp',
};

/**
 * Database Operation Types Enum
 */
const DatabaseOperation = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
};

/**
 * JWT Token Types Enum
 */
const TokenType = {
  ACCESS: 'access',
  REFRESH: 'refresh',
  RESET: 'reset',
};

/**
 * Mail Template Types Enum
 */
const MailTemplateType = {
  RESET_PASSWORD: 'reset-password',
  WELCOME: 'welcome',
  NOTIFICATION: 'notification',
};

module.exports = {
  HttpStatus,
  MessageCode,
  UserStatus,
  ValidSource,
  FileUploadType,
  DatabaseOperation,
  TokenType,
  MailTemplateType,
};
