const rateLimiter = require('./rateLimit.middleware');
const {
  authenticateHeaders,
  authenticateUserToken,
  authenticateTemporaryToken,
  authenticateTokenOrSecretKey,
  checkAccessAndPermission,
} = require('./systemAuth.middleware');
const UploadMiddleware = require('./upload.middleware');
const { validate } = require('./validation.middleware');

module.exports = {
  UploadMiddleware,
  authenticateHeaders,
  authenticateUserToken,
  authenticateTemporaryToken,
  authenticateTokenOrSecretKey,
  validate,
  rateLimiter,
  checkAccessAndPermission,
};
