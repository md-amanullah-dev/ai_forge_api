const { MessageCode } = require('@/types');

const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('AuthController');

const { AuthService, UserService, OTPService, RoleService } = require('@/services');

// Handle user login
const loginAsync = async (req, res) => {
  try {
    // Constants for security configuration
    const MAX_LOGIN_ATTEMPTS = 5;
    const LOCK_DURATION_MINUTES = 15;
    const SECURITY_MESSAGE = 'Invalid username or password';

    // 1. Input Validation
    const options = {
      caseSensitive: true,
      schema: {
        username: { type: 'string' },
        password: { type: 'string' },
      },
    };

    const filterBuilder = new FilterEngine(req.body, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Login validation failed:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const { filters } = buildResult.data;
    const { username, password } = filters;
    const currentTimestamp = GeneralHelper.getCurrentTimestamp();

    // 2. Find User (using email or username)
    const existingUser = await UserService.checkUserExistsAsync(filters);
    if (!existingUser?.ID) {
      logger.warn(`Login attempt for non-existent user: ${username}`);
      return response({ error: MessageCode.UNAUTHORIZED, message: SECURITY_MESSAGE }, res);
    }

    // 3. Check Account Status (before password verification)
    if (existingUser.locked_until && existingUser.locked_until > currentTimestamp) {
      const remainingMinutes = Math.ceil((existingUser.locked_until - currentTimestamp) / 60);
      return response(
        {
          error: MessageCode.FORBIDDEN,
          message: `Account is temporarily locked. Please try again in ${remainingMinutes} minute(s).`,
        },
        res
      );
    }
    if (!existingUser.is_active) {
      return response({ error: MessageCode.FORBIDDEN, message: 'Account is inactive. Please contact support.' }, res);
    }
    if (!existingUser.is_verified) {
      return response({ error: MessageCode.FORBIDDEN, message: 'Please verify your email address before logging in.' }, res);
    }

    // 4. Verify Password
    const isPasswordCorrect = await GeneralHelper.verifyPassword(password, existingUser.password_hash);
    if (!isPasswordCorrect) {
      // Increment failed attempts
      const newAttempts = existingUser.login_attempts + 1;

      if (newAttempts >= MAX_LOGIN_ATTEMPTS) {
        // Lock the account
        const lockedUntil = Math.floor(new Date().setMinutes(new Date().getMinutes() + LOCK_DURATION_MINUTES) / 1000);
        await UserService.saveUserAsync({ login_attempts: 0, locked_until: lockedUntil }, existingUser.ID);
        logger.warn(`Account locked for user ID: ${existingUser.ID}`);

        return response(
          {
            error: MessageCode.FORBIDDEN,
            message: `Too many failed attempts. Account locked for ${LOCK_DURATION_MINUTES} minute(s).`,
          },
          res
        );
      } else {
        // Record failed attempt
        await UserService.saveUserAsync({ login_attempts: newAttempts }, existingUser.ID);
        const attemptsLeft = MAX_LOGIN_ATTEMPTS - newAttempts;
        logger.warn(`Failed login attempt for user ID: ${existingUser.ID}. Attempts left: ${attemptsLeft}`);
      }

      return response({ error: MessageCode.UNAUTHORIZED, message: SECURITY_MESSAGE }, res);
    }

    // 5. Successful Login - Reset security counters
    await UserService.saveUserAsync({ login_attempts: 0, locked_until: 0, last_login_at: currentTimestamp }, existingUser.ID);

    // 6. Save User Session
    const tokenPayload = { ID: existingUser.ID, email: existingUser.email, username: existingUser.username };
    const token = GeneralHelper.generateJWT(tokenPayload, { expiresIn: '1d' });
    const clientIp = GeneralHelper.getClientIp(req);
    const userAgent = GeneralHelper.parseUserAgent(req.headers['user-agent'] || 'Unknown');

    await AuthService.saveUserSessionAsync({
      user_id: existingUser.ID,
      session_token: token,
      ip_address: clientIp,
      user_agent: userAgent,
      is_active: true,
      expires_at: currentTimestamp + 86400, // 1 day expiry
      last_used_at: currentTimestamp,
    });

    // 7. Get user roles
    const roles = await UserService.getUserRolesAsync(existingUser.ID);
    if (roles.error) return response(roles, res);

    // 8. Prepare Response (exclude sensitive data)
    existingUser.last_login_at = currentTimestamp;
    const { password_hash, login_attempts, locked_until, ...safeUserData } = existingUser;

    return response({ user: safeUserData, roles, _token: token }, res, 'Logged in successfully');
  } catch (error) {
    logger.error('Error in login controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Handle user logout
const logoutAsync = async (req, res) => {
  try {
    const result = await AuthService.invalidateUserSessionAsync(req._token);
    if (result.error) return response(result, res);

    return response({}, res, 'Logged out successfully');
  } catch (error) {
    logger.error('Error in logout controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Sends a one-time password (OTP) to a user's email address
const sendOTPAsync = async (req, res) => {
  try {
    // Constructs a filters object based on the provided request parameters.
    const options = {
      caseSensitive: true,
      schema: {
        email: { type: 'string' },
        username: { type: 'string' },
        password: { type: 'string' },
      },
      customValidators: {
        email: (value) => {
          const isValid = GeneralHelper.isValidEmail(value);
          return isValid || 'Invalid email address';
        },
        username: (value) => {
          const isValid = GeneralHelper.isValidUsername(value);
          return isValid || 'Invalid username';
        },
        password: (value) => {
          const isValid = GeneralHelper.isValidPassword(value);
          return isValid || 'Invalid password';
        },
      },
    };
    const filterBuilder = new FilterEngine(req.body, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in sendOtp controller:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const { data } = buildResult;

    // Checks if the user has exceeded the maximum number of OTP attempts
    const rsAttemptCheck = await OTPService.checkOTPAttemptsAsync(data.filters);
    if (rsAttemptCheck.attempted) {
      return response({ error: MessageCode.TOO_MANY_REQUESTS, message: 'OTP is already sent. Please wait for some time.' }, res);
    }

    // Checks if the user already exists based on the email or username
    const existingUser = await UserService.checkUserExistsAsync(data.filters);
    if (existingUser.error) return response(existingUser, res);

    let user = existingUser;
    if (!existingUser?.ID) {
      // If the user doesn't exist, create a new user
      user = await UserService.saveUserAsync(data.filters);
      if (user.error) return response(user, res);

      // Assign default (User) role with (View) permission to the new user
      await RoleService.assignDefaultRoleAsync(user.insertId);
    }

    // Generate OTP
    const otp = GeneralHelper.generateOTP(6);
    const accessToken = GeneralHelper.generateRandomString(20);
    const userEmail = data.filters.email;
    const expiresInTime = 5; // expires in in 5 minutes
    const validUpto = Math.floor(new Date().setMinutes(new Date().getMinutes() + expiresInTime) / 1000);
    const token = GeneralHelper.generateJWT({ userIdentity: userEmail }, { expiresIn: `${expiresInTime}m` });

    // Send OTP on email
    const otpMailResp = await AuthService.sendOTPMailAsync({ email: userEmail, otp });
    if (otpMailResp.error) return response(otpMailResp, res);

    // Save OTP to database
    const otpPayload = {
      code: otp,
      user_identity: userEmail,
      to_type: 2, // 1 = SMS, 2 = Email, 12 = SMS and Email
      purpose: 'Registration',
      access_token: accessToken,
      valid_upto: validUpto,
    };
    const otpResult = await OTPService.saveRecordAsync(otpPayload);
    if (otpResult.error) return response(otpResult, res);

    return response({ _token: token, accessToken }, res, 'OTP sent successfully');
  } catch (error) {
    logger.error('Error in sendOtp controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Verifies a one-time password (OTP) for user authentication
const verifyOTPAsync = async (req, res) => {
  try {
    const requestData = {
      otp: req.body.otp || null,
      access_token: req.body.access_token || null,
      user_identity: req.decoded.userIdentity,
      now: GeneralHelper.getCurrentTimestamp(),
    };

    // Validates and constructs a filters object based on the provided request body.
    const validationOptions = {
      schema: {
        now: { type: 'number' },
        otp: { type: 'number' },
        access_token: { type: 'string' },
        user_identity: { type: 'string' },
      },
      customValidators: {
        otp: (value) => {
          if (value === undefined || value === null) return 'otp is required';
          const otpStr = String(value);
          if (!/^\d{6}$/.test(otpStr)) return 'Invalid OTP format';

          return true;
        },
        access_token: (value) => {
          if (typeof value !== 'string') return 'access_token is required and it must be a string';
          if (value.length !== 20) return 'Invalid access token';

          return true;
        },
      },
    };
    const filterBuilder = new FilterEngine(requestData, validationOptions);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in verifyOTP:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    // Marks the OTP as verified if valid
    const result = await OTPService.verifyOTPAsync(requestData);
    if (result.error) return response(result, res);

    // Update user status to active and verified if the user is not verified
    let user = await UserService.getUserByIdentifierAsync({ email: requestData.user_identity });
    if (user.error) return response(user, res);
    if (!user.is_verified) {
      const usrPayload = { is_active: 1, is_verified: 1, email_verified_at: requestData.now };
      const updateResult = await UserService.saveUserAsync(usrPayload, user.ID);
      if (updateResult.error) return response(updateResult, res);

      // Send welcome email
      const welcomeMailResp = await AuthService.sendWelcomeMailAsync({ email: user.email, userName: user.username });
      if (welcomeMailResp.error) return response(welcomeMailResp, res);
    }

    // Save User Session & Generate a fresh token for the user after successful OTP verification
    const tokenPayload = { ID: user.ID, email: user.email, username: user.username };
    const token = GeneralHelper.generateJWT(tokenPayload, { expiresIn: '1d' });
    const clientIp = GeneralHelper.getClientIp(req);
    const userAgent = GeneralHelper.parseUserAgent(req.headers['user-agent'] || 'Unknown');
    const currentTimestamp = GeneralHelper.getCurrentTimestamp();

    await AuthService.saveUserSessionAsync({
      user_id: user.ID,
      session_token: token,
      ip_address: clientIp,
      user_agent: userAgent,
      is_active: true,
      expires_at: currentTimestamp + 86400, // 1 day expiry
      last_used_at: currentTimestamp,
    });

    return response({ _token: token }, res, 'OTP verified successfully');
  } catch (error) {
    logger.error('Error in verifyOtp controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Retrieves the profile of the authenticated user
const getUserProfileAsync = async (req, res) => {
  try {
    const requestData = await UserService.getUserByIdentifierAsync({ ID: req.decoded.ID });
    if (requestData.error) return response(requestData, res);

    const { password_hash, login_attempts, locked_until, ...safeUserData } = requestData;

    return response(safeUserData, res);
  } catch (error) {
    logger.error('Error in getUserProfile:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

module.exports = {
  loginAsync,
  logoutAsync,
  sendOTPAsync,
  verifyOTPAsync,
  getUserProfileAsync,
};
