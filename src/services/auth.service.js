const ENV = require('@/config/env');

const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('AuthService');

const { UserSessionsModel } = require('@/model/user.model');

const { sendMail } = require('./mail.service');

class AuthService {
  /**
   * Checks if there is an active user session for the given token.
   * @param {string} token - The session token to check.
   * @returns {Promise<Object|boolean>} - Returns true if an active session exists, otherwise returns an error object.
   */
  static checkActiveSessionAsync = async (token = null) => {
    try {
      let query = UserSessionsModel.where(`session_token = ?`).where(`is_active = 1`).where(`expires_at > UNIX_TIMESTAMP()`);
      query.dataSet = [token];

      const session = await query.get();
      if (session.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: session.error?.sqlMessage || 'Error while fetching active session',
        };
      }
      if (!session?.length) {
        return {
          error: MessageCode.INVALID_TOKEN,
          message: 'Your session has expired. Please log in again.',
        };
      }

      return true;
    } catch (error) {
      logger.error('Error in checkActiveSession:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  };

  /**
   * Saves or updates a user session in the database.
   * @param {Object} data - The session data to be saved or updated.
   * @param {number|null} sessionID - The ID of the session to update. If null, a new session will be created.
   * @returns {Promise<Object>} - An object containing the result of the save/update operation.
   */
  static saveUserSessionAsync = async (data = {}, sessionID = null) => {
    try {
      let session = null;
      if (!sessionID) {
        session = await UserSessionsModel.create(data);
      } else {
        session = await UserSessionsModel.where(`ID = ${sessionID}`).update(data);
      }

      if (session.error) {
        if (['VALIDATION_ERROR'].includes(session.error)) return session;
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: session.error?.sqlMessage || 'Error while saving user session',
        };
      }

      return session;
    } catch (error) {
      logger.error('Error in saveUserSession:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  };

  /**
   * Invalidates a user session by setting its is_active field to false.
   * @param {number} token - The session token to invalidate.
   * @returns {Promise<Object>} - An object containing the result of the session invalidation operation.
   */
  static invalidateUserSessionAsync = async (token = null) => {
    try {
      const currentTimestamp = GeneralHelper.getCurrentTimestamp();
      const session = await UserSessionsModel.where(`session_token = '${token}'`).update({
        is_active: false,
        expires_at: currentTimestamp,
        last_used_at: currentTimestamp,
      });

      if (session.error) {
        if (['VALIDATION_ERROR'].includes(session.error)) return session;
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: session.error?.sqlMessage || 'Error while invalidating user session',
        };
      }

      return session;
    } catch (error) {
      logger.error('Error in invalidateUserSession:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  };

  /**
   * Sends a OTP code email to the specified email address.
   * @param {string} param.email - The email address of the user.
   * @param {string} param.otp - The OTP code to be included in the email.
   * @returns {Promise<Object>} - An object containing the result of the email sending operation.
   */
  static sendOTPMailAsync = async (param = {}) => {
    const currentYear = new Date().getFullYear();
    const mailSubject = `Your TaskFlow Verification Code is ${param.otp} - Time Sensitive`;
    const mailBody = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Your OTP for Login</title></head><body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f8f9fa; font-size: 14px; margin: 0; padding: 0; color: #212529;"><div class="email-container" style="max-width: 600px; margin: 30px auto; background-color: #fff; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);"><div class="email-header" style="text-align: center; background: linear-gradient(135deg, #495057 0%, #343a40 100%); color: white; padding: 30px 20px;"><div class="header-icon" style="display: inline-block; width: 60px; height: 60px; background: rgba(255, 255, 255, 0.1); border-radius: 50%; margin-bottom: 15px; color: white; font-size: 24px; font-weight: 600; border: 2px solid rgba(255, 255, 255, 0.2); line-height: 60px; text-align: center;">TF</div><h1 style="margin: 0; font-size: 26px; font-weight: 600; color: white;">TaskFlow</h1><div class="header-subtitle" style="margin: 8px 0 0; font-size: 13px; color: rgba(255, 255, 255, 0.8); font-weight: 400;">Productivity Management System</div></div><div class="email-body" style="padding: 20px 30px; line-height: 1.6;"><p>Dear User,</p><p>You have requested a One-Time Password (OTP) to access your TaskFlow account. Use the following OTP to complete your login:</p><div style="text-align: center;"><div class="otp-code" style="display: inline-block; background-color: #f8f9fa; border: 2px dashed #c1064f; padding: 15px 30px; font-size: 32px; font-weight: bold; letter-spacing: 10px; color: #c1064f; border-radius: 8px; margin: 15px 0; text-align: center; font-family: monospace;"> ${param.otp} </div></div><p class="expiry-note" style="color: #dc3545; font-weight: 600;"> ⚠️ This OTP is valid for <b>5 minutes</b> only. Please use it before it expires. </p><div class="security-note" style="background-color: #fff8e1; border-left: 4px solid #ffc107; padding: 12px 15px; margin: 20px 0; border-radius: 4px;"><p style="margin: 0 0 10px 0;"><b>Security Alert:</b></p><ul style="margin: 10px 0; padding-left: 20px;"><li>Never share this OTP with anyone</li><li>Our team will never ask for your OTP</li><li>If you didn't request this OTP, please secure your account immediately</li></ul></div><p>Alternatively, you can click the button below to verify your OTP:</p><p style="text-align: center;"><a href="${ENV.URLS.PORTAL_BASE_URL}/account/verify-otp" style="display: inline-block; text-decoration: none; background-color: #c1064f; color: #fff; padding: 10px 24px; border-radius: 5px; font-size: 14px; margin-top: 10px;"> Verify OTP Now </a></p><br><p><b>Thanks,</b><br>TaskFlow Team</p></div><div class="email-footer" style="text-align: center; padding: 15px; background-color: #f1f1f1; font-size: 14px; color: #555;"><p><i>Note: Don't reply to this email as this is a system-generated email.</i></p><small style="font-size: 12px; display: block; margin-top: 5px;"> &copy; <span id="current-year">${currentYear}</span> TaskFlow. All rights reserved. </small></div></div></body></html>`;

    const mailObj = { email: param.email, subject: mailSubject, html: mailBody, isTplRequired: false };
    const mailResp = await sendMail(mailObj);
    if (mailResp.error) {
      return { error: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong. Please try again later.' };
    }
    if (mailResp.status === 0) {
      return { error: 'BAD_REQUEST', message: mailResp?.message || 'Email not sent. Please try again later.' };
    }

    return mailResp;
  };

  /**
   * Send welcome mail to user
   * @param {string} param.email - The email address of the user.
   * @param {string} param.userName - The name of the user.
   * @returns {Object} - Mail response
   */
  static sendWelcomeMailAsync = async (param = {}) => {
    const currentYear = new Date().getFullYear();
    const mailSubject = `Welcome to TaskFlow - Your account is ready!`;
    const mailBody = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Welcome to TaskFlow!</title></head><body style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f8f9fa; font-size: 14px; margin: 0; padding: 0; color: #212529;"><div class="email-container" style="max-width: 600px; margin: 30px auto; background-color: #fff; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);"><div class="email-header" style="text-align: center; background: linear-gradient(135deg, #495057 0%, #343a40 100%); color: white; padding: 30px 20px;"><div class="header-icon" style="display: inline-block; width: 60px; height: 60px; background: rgba(255, 255, 255, 0.1); border-radius: 50%; margin-bottom: 15px; color: white; font-size: 28px; font-weight: 600; border: 2px solid rgba(255, 255, 255, 0.2); line-height: 60px; text-align: center;"> 👋 </div><h1 style="margin: 0; font-size: 26px; font-weight: 600; color: white;">Welcome to TaskFlow!</h1><div class="header-subtitle" style="margin: 8px 0 0; font-size: 13px; color: rgba(255, 255, 255, 0.8); font-weight: 400;"> Your account is ready </div></div><div class="email-body" style="padding: 30px; line-height: 1.6; text-align: center;"><p style="font-size: 16px; margin-bottom: 25px;"> Hello <strong>${param.userName}</strong>,<br> Thank you for joining TaskFlow! </p><div style="background-color: #f8f9fa; border-radius: 8px; padding: 25px; margin: 25px 0;"><p style="font-size: 15px; margin: 0;"> Your account has been successfully created.<br> You can now access all TaskFlow features. </p></div><p style="margin: 30px 0;"><a href="${ENV.URLS.PORTAL_BASE_URL}/dashboard" style="display: inline-block; text-decoration: none; background-color: #c1064f; color: #fff; padding: 12px 32px; border-radius: 5px; font-size: 15px; font-weight: 600;"> Get Started </a></p><p style="font-size: 13px; color: #6c757d; margin-top: 30px;"> Need help? <a href="mailto:support@taskflow.com" style="color: #c1064f;">Contact our support team</a></p><br><p><b>Welcome aboard,</b><br> The TaskFlow Team</p></div><div class="email-footer" style="text-align: center; padding: 20px; background-color: #f1f1f1; font-size: 14px; color: #555;"><p style="margin: 0 0 10px 0; font-size: 12px;"><i>This is a system-generated email. Please do not reply.</i></p><small style="font-size: 11px; display: block; margin-top: 5px; color: #6c757d;"> &copy; <span id="current-year">${currentYear}</span> TaskFlow. All rights reserved. </small></div></div></body></html>`;

    const mailObj = { email: param.email, subject: mailSubject, html: mailBody, isTplRequired: false };
    const mailResp = await sendMail(mailObj);
    if (mailResp.error) {
      return { error: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong. Please try again later.' };
    }
    if (mailResp.status === 0) {
      return { error: 'BAD_REQUEST', message: mailResp?.message || 'Email not sent. Please try again later.' };
    }

    return mailResp;
  };
}

module.exports = AuthService;
