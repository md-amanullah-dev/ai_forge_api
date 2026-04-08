/**
 * Types Index
 * Centralized import/export for all types, enums, and interfaces
 */

const {
  HttpStatus,
  MessageCode,
  UserStatus,
  ValidSource,
  FileUploadType,
  DatabaseOperation,
  TokenType,
  MailTemplateType,
} = require('./enums');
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
  // Back-compat aliases
  BaseResponse,
  PaginationInfo,
  User,
  MailRequest,
  DatabaseQuery,
  FilterBuilderOptions,
  JWTPayload,
  ValidationError,
  APIResponse,
  FileUpload,
  Term,
  TermType,
} = require('./interfaces');
// Import unified validators
const {
  validateBaseResponse,
  validateUser,
  validateMailRequest,
  validatePaginationInfo,
  validateJWTPayload,
  validateFileUpload,
  validateTerm,
  validateTermType,
  validateAnalyticsData,
  validateSendResetLinkRequest,
  validateByInterfaceName,
  createAPIResponse,
  createErrorResponse,
  EnhancedInterfaces,
} = require('./unified-validators');

module.exports = {
  // Enums
  HttpStatus,
  MessageCode,
  UserStatus,
  ValidSource,
  FileUploadType,
  DatabaseOperation,
  TokenType,
  MailTemplateType,

  // Interfaces
  // New I* exports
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

  // Backward-compatible aliases
  BaseResponse,
  PaginationInfo,
  User,
  MailRequest,
  DatabaseQuery,
  FilterBuilderOptions,
  JWTPayload,
  ValidationError,
  APIResponse,
  FileUpload,
  Term,
  TermType,

  // Validators (unified system)
  validateBaseResponse,
  validateUser,
  validateMailRequest,
  validatePaginationInfo,
  validateJWTPayload,
  validateFileUpload,
  validateTerm,
  validateTermType,
  validateAnalyticsData,
  validateSendResetLinkRequest,
  validateByInterfaceName,
  createAPIResponse,
  createErrorResponse,

  // Enhanced interfaces for advanced usage
  EnhancedInterfaces,
};
