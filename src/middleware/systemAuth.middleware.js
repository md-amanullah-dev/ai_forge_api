const ExtractJwt = require('passport-jwt').ExtractJwt;

const { validSource } = require('@/config/constants');
const ENV = require('@/config/env');

const { MessageCode, HttpStatus } = require('@/types');

const { response } = require('@/utils/response.util');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('SystemAuthenticator');

const { UserService, AuthService, AccessService } = require('@/services');

const authorizedSources = [...validSource];
const extractedJwtToken = ExtractJwt.fromAuthHeaderAsBearerToken();
const secretKey = ENV.JWT.SECRET_KEY;
const debugSecretKey = ENV.DEBUG.SECRET_KEY;

if (!secretKey) {
  logger.error('JWT_SECRET_KEY is not defined in environment variables.');
}

// Utility to send error responses using unified response util
const sendErrorResponse = (res, status, message, messageCode) => {
  // Avoid double-send if a downstream util already wrote headers
  if (res.headersSent) return;
  return response({ error: messageCode, message }, res, null, status);
};

// Function to verify JWT token
const verifyToken = (req) => {
  return new Promise((resolve, reject) => {
    // Extract token using existing method or fallback to helper
    let token = extractedJwtToken(req);

    // Fallback to helper method if passport extraction fails
    if (!token) {
      token = GeneralHelper.extractTokenFromHeader(req.headers.authorization);
    }

    if (!token) {
      return reject({
        status: HttpStatus.UNAUTHORIZED,
        messageCode: MessageCode.UNAUTHORIZED,
        message: 'Token missing',
        payload: null,
      });
    }

    // Use GeneralHelper for JWT verification
    const verificationResult = GeneralHelper.verifyJWT(token);

    if (!verificationResult.success) {
      const code = verificationResult.expired ? MessageCode.TOKEN_EXPIRED : MessageCode.UNAUTHORIZED;
      const msg = verificationResult.expired ? 'Token expired' : 'Invalid token';

      logger.warn('Token verification failed', {
        error: verificationResult.error,
        message: verificationResult.message,
        clientIp: GeneralHelper.getClientIp(req),
      });

      return reject({
        status: HttpStatus.UNAUTHORIZED,
        messageCode: code,
        message: msg,
        payload: null,
      });
    }

    req._token = token;
    resolve(verificationResult.payload);
  });
};

// Function to validate user based on decoded JWT payload
const validateUser = async (decoded) => {
  const { ID: USER_ID } = decoded;

  // Validate required fields in decoded token
  const requiredFields = ['ID'];
  const validation = GeneralHelper.validateRequiredFields(decoded, requiredFields);
  if (!validation.isValid) {
    logger.warn('Invalid token payload structure', { decoded: GeneralHelper.maskSensitiveData(JSON.stringify(decoded)) });
    throw {
      status: HttpStatus.UNAUTHORIZED,
      message: 'Invalid token structure',
      messageCode: MessageCode.INVALID_TOKEN,
    };
  }

  const userDetails = await UserService.checkUserExistsAsync({ ID: USER_ID });

  if (!userDetails) {
    logger.warn('User not found for token', { USER_ID: GeneralHelper.maskSensitiveData(USER_ID.toString()) });
    throw {
      status: HttpStatus.FORBIDDEN,
      message: 'You are not authorized to access this data',
      messageCode: MessageCode.FORBIDDEN,
    };
  } else if (userDetails.error) {
    logger.error('Database error during user validation', { error: userDetails.error });
    throw {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: userDetails.error.message || 'Server error. Please try again later.',
      messageCode: MessageCode.INTERNAL_SERVER_ERROR,
    };
  }

  return userDetails;
};

// Middleware to authenticate headers
const authenticateHeaders = (req, res, next) => {
  const source = req.headers.source;
  const clientIp = GeneralHelper.getClientIp(req);
  const userAgent = GeneralHelper.parseUserAgent(req.headers['user-agent']);

  // Validate source using helper
  if (!GeneralHelper.isValidSource(source, authorizedSources)) {
    logger.warn('Unauthorized source attempt', {
      source,
      clientIp: GeneralHelper.maskSensitiveData(clientIp, 3, 0),
      userAgent: userAgent.browser,
    });
    return sendErrorResponse(res, 401, 'Unauthorized source', MessageCode.UNAUTHORIZED);
  }
  next();
};

const authenticateToken = async (req, res, next, validateUserFlag = false) => {
  try {
    const decoded = await verifyToken(req);

    if (validateUserFlag) {
      // Check if session is active
      const session = await AuthService.checkActiveSessionAsync(req._token);
      if (session.error) {
        throw {
          status: HttpStatus.FORBIDDEN,
          message: session.message,
          messageCode: session.error,
        };
      }

      const user = await validateUser(decoded);
      req.decoded = user;
      ENV.USER_CONTEXT.USER_ID = user.ID;
    } else {
      req.decoded = decoded;
    }
    next();
  } catch (error) {
    logger.error('Error in authenticateToken, sending error response', { error: error.message });
    return sendErrorResponse(
      res,
      error.status || HttpStatus.INTERNAL_SERVER_ERROR,
      error.message || 'Internal Server Error',
      error.messageCode || MessageCode.INTERNAL_SERVER_ERROR
    );
  }
};

// Specific middleware for user token
const authenticateUserToken = (req, res, next) => authenticateToken(req, res, next, true);

// Specific middleware for temporary token
const authenticateTemporaryToken = (req, res, next) => authenticateToken(req, res, next, false);

// Middleware to allow access via a valid bearer token or a debug secret key
const authenticateTokenOrSecretKey = async (req, res, next) => {
  // Option 1: valid bearer token (no response on failure here)
  try {
    const decoded = await verifyToken(req);
    return next();
  } catch (e) {
    // ignore and try secret key
  }

  // Option 2: debug secret key header/query
  const providedSecret = req.query.secretKey || req.headers['x-secret-key'];
  if (providedSecret && debugSecretKey && providedSecret === debugSecretKey) {
    return next();
  }

  // If neither token nor secret key works, send a single forbidden response
  return sendErrorResponse(res, HttpStatus.FORBIDDEN, 'Forbidden: Authentication failed', MessageCode.FORBIDDEN);
};

/**
 * Middleware for flexible module access and permission checking.
 * @param {string} moduleSlug - The slug of the module to check access for.
 * @param {string} permission - The specific permission required ('view', 'add', 'edit', 'delete', 'full').
 */
const checkAccessAndPermission = (moduleSlug, permission = 'view') => {
  return async (req, res, next) => {
    try {
      // 1. Ensure user is authenticated (req.decoded should exist from authenticateUserToken)
      if (!req.decoded || !req.decoded.ID) {
        logger.warn('Access check failed: User not authenticated');
        return sendErrorResponse(res, HttpStatus.UNAUTHORIZED, 'Unauthorized: User not authenticated', MessageCode.UNAUTHORIZED);
      }

      const userId = req.decoded.ID;

      // Map permission string to database column name
      const permissionMap = {
        view: 'a_view',
        add: 'a_add',
        edit: 'a_edit',
        delete: 'a_delete',
        full: 'a_full',
      };

      const dbPermissionField = permissionMap[permission.toLowerCase()] || 'a_view';

      // 2. Check module access and permission via AccessService
      const accessResult = await AccessService.checkUserPermissionAsync(userId, moduleSlug, dbPermissionField);
      if (accessResult.error) throw accessResult;

      if (!accessResult.success) {
        logger.warn('Access forbidden', { userId, moduleSlug, permission });
        return sendErrorResponse(
          res,
          HttpStatus.FORBIDDEN,
          'Forbidden: Access denied for this module or permission',
          MessageCode.FORBIDDEN
        );
      }

      next();
    } catch (error) {
      logger.error('Error in checkAccessAndPermission middleware:', error);
      return sendErrorResponse(
        res,
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        error.message || 'Internal Server Error',
        error.messageCode || MessageCode.INTERNAL_SERVER_ERROR
      );
    }
  };
};

module.exports = {
  authenticateHeaders,
  authenticateUserToken,
  authenticateTemporaryToken,
  authenticateTokenOrSecretKey,
  checkAccessAndPermission,
};
