/**
 * Interfaces for the application
 * Type definitions and data structures
 */

/**
 * Base Response Interface
 * @interface BaseResponse
 */
const IBaseResponse = {
  status: Number, // 0 or 1
  message: 'String | Array',
  payload: Object,
  messageCode: String,
  paginationInfo: 'IPaginationInfo | null',
};

/**
 * Pagination Interface
 * @interface PaginationInfo
 */
const IPaginationInfo = {
  total: Number,
  totalPages: Number,
  current_page: Number,
  recPerPage: Number,
  nextPage: 'Number | null',
  previousPage: 'Number | null',
};

/**
 * User Interface
 * @interface User
 */
const IUser = {
  ID: Number,
  name: String,
  email: String,
  phone: String,
  status: Number, // UserStatus enum
  roles: String,
  created_at: Number,
  lastLogin: Number,
};

/**/

/**
 * Mail Request Interface
 * @interface MailRequest
 */
const IMailRequest = {
  email: String,
  subject: String,
  html: String,
  isTplRequired: Boolean,
  // templatePath: 'String | null',
  // templateData: 'Array | null',
  // cc: 'String | null',
  // bcc: 'String | null',
  // attachments: 'Array | null',
};

/**
 * Database Query Interface
 * @interface DatabaseQuery
 */
const IDatabaseQuery = {
  tableName: String,
  where: String,
  data: Object,
  orderBy: 'String | null',
  limit: 'Number | null',
  offset: 'Number | null',
};

/**
 * Filter Builder Interface
 * @interface FilterBuilderOptions
 */
const IFilterBuilderOptions = {
  parseNumbers: Boolean,
  parseBooleans: Boolean,
  sanitizeStrings: Boolean,
  defaultValues: Object,
  allowedKeys: 'Array | null',
  keyMapping: Object,
};

/**
 * JWT Payload Interface
 * @interface JWTPayload
 */
const IJwtPayload = {
  USER_ID: Number,
  email: 'String | null',
  iat: Number,
  exp: Number,
};

/**
 * Validation Error Interface
 * @interface ValidationError
 */
const IValidationError = {
  error: String,
  message: 'String | Array',
  field: 'String | null',
};

/**
 * API Response Interface
 * @interface APIResponse
 */
const IApiResponse = {
  status: Number,
  message: String,
  payload: Object,
  messageCode: String,
  paginationInfo: 'IPaginationInfo | null',
};

/**
 * File Upload Interface
 * @interface FileUpload
 */
const IFileUpload = {
  fieldname: String,
  originalname: String,
  encoding: String,
  mimetype: String,
  size: Number,
  destination: String,
  filename: String,
  path: String,
};

/**
 * Term Interface
 * @interface Term
 */
const ITerm = {
  termId: Number,
  termText: String,
  termTextLng: String,
  slug: String,
  termLabel: String,
  created_at: Number,
  updated_at: Number,
};

/**
 * Term Type Interface
 * @interface TermType
 */
const ITermType = {
  termTypeId: Number,
  termId: Number,
  termTypeSlug: String,
  parent: 'Number | null',
  isActive: Number,
  priority: 'Number | null',
  description: 'String | null',
  created_at: Number,
  updated_at: Number,
  created_by: 'Number | null',
  updated_by: 'Number | null',
  trashed_at: 'Number | null',
  trashed_by: 'Number | null',
};

/**
 * Analytics Data Interface
 * @interface AnalyticsData
 */
const IAnalyticsData = {
  totalUsers: Number,
  totalMemes: Number,
  totalJudges: Number,
  approvedMemes: Number,
  pendingMemes: Number,
  rejectedMemes: Number,
  publishedMemes: Number,
  unpublishedMemes: Number,
  dateRange: {
    start: String,
    end: String,
  },
};

/**
 * Send Reset Link Request Interface
 * @interface SendResetLinkRequest
 */
const ISendResetLinkRequest = {
  email: String,
  token: String,
};

module.exports = {
  // New I* names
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

  // Backward-compatible aliases (temporary)
  BaseResponse: IBaseResponse,
  PaginationInfo: IPaginationInfo,
  User: IUser,
  MailRequest: IMailRequest,
  DatabaseQuery: IDatabaseQuery,
  FilterBuilderOptions: IFilterBuilderOptions,
  JWTPayload: IJwtPayload,
  ValidationError: IValidationError,
  APIResponse: IApiResponse,
  FileUpload: IFileUpload,
  Term: ITerm,
  TermType: ITermType,
  AnalyticsData: IAnalyticsData,
  SendResetLinkRequest: ISendResetLinkRequest,
};
