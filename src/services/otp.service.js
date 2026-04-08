const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('OTPService');

const { OTPModel } = require('@/model/otp.model');

class OTPService extends OTPModel {
  /**
   * Checks the number of OTP attempts for a given phone number or email address.
   * @param {string} params.phone - Phone number
   * @param {string} params.email - Email address
   * @returns {Promise<Object>} - Result containing the number of OTP attempts
   * @throws {Error} - Throws an error if something goes wrong
   */
  static async checkOTPAttemptsAsync(params = {}) {
    try {
      const { phone = null, email = null } = params;

      let query = this.select(`attempted`)
        .where(`to_type IN (1, 2, 12)`)
        .where(`valid_upto > UNIX_TIMESTAMP()`)
        .orWhere(`user_identity = ? | user_identity = ?`)
        .orWhere(`verified_at IS NULL | verified_at = 0`);

      query.dataSet = [phone, email];

      const result = await query.find();
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while checking OTP attempts',
        };
      }

      return {
        attempted: result.attempted !== undefined,
      };
    } catch (error) {
      logger.error('Error in checkOTPAttempts:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Saves a new OTP record or updates an existing one.
   *
   * @param {string} options.user_identity - User identity (phone number or email address)
   * @param {string} options.code - OTP code
   * @param {string} options.access_token - Access token
   * @returns {Promise<Object>} - Result containing the saved OTP data
   * @throws {Error} - Throws an error if something goes wrong
   */
  static async saveRecordAsync(data, options = {}) {
    try {
      if (!data) return;

      let result = {};
      if (options.user_identity && options.code && options.access_token) {
        result = await this.where(`to_type IN (1, 2, 12)`)
          .where(`code = ${options.code}`)
          .where(`access_token = '${options.access_token}'`)
          .where(`user_identity = '${options.user_identity}'`)
          .update(data);
      } else {
        result = await this.create(data);
      }

      if (result.error) {
        if (result.error === 'VALIDATION_ERROR') return result;
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while saving OTP',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in saveRecord:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Verifies a one-time password (OTP) for user authentication.
   *
   * @param {string} params.user_identity - User identity (phone number or email address)
   * @param {string} params.access_token - Access token
   * @param {string} params.otp - OTP code
   * @param {number} params.now - Current timestamp
   * @returns {Promise<Object>} - Result containing the verification result or error details
   * @throws {Error} - Throws an error if something goes wrong
   */
  static async verifyOTPAsync(params = {}) {
    try {
      const { user_identity, access_token, otp, now } = params;

      let query = this.select(`valid_upto, verified_at, attempted`)
        .where(`to_type IN (1, 2, 12)`)
        .where(`user_identity = ?`)
        .where(`access_token = ?`)
        .where(`code = ?`);

      query.dataSet = [user_identity, access_token, otp];

      const result = await query.find();
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while verifying OTP',
        };
      }

      // Check if OTP is valid
      if (!result || !result.valid_upto || result.valid_upto < now) {
        return {
          error: MessageCode.UNAUTHORIZED,
          message: 'Invalid or expired OTP',
        };
      }

      // Check if OTP is already verified
      if (result.verified_at > 0) {
        return { error: MessageCode.UNPROCESSABLE_ENTITY, message: 'OTP already verified' };
      }

      // Mark OTP as verified
      const saveResult = await this.saveRecordAsync(
        { verified_at: now, attempted: result.attempted + 1 },
        { user_identity, access_token, code: otp }
      );
      if (saveResult.error) return saveResult;

      return saveResult;
    } catch (error) {
      logger.error('Error in verifyOTP:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }
}

module.exports = OTPService;
