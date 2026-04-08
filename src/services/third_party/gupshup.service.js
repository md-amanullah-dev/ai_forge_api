const { USER_ID, PASSWORD } = require('@/config/env').GUPSHUP;

const { logger } = require('@/logger');

/**
 * SMSService class for handling SMS and OTP functionalities
 */
class SMSService {
  constructor() {
    this.baseUrl = 'http://enterprise.smsgupshup.com/GatewayAPI/rest';
    this.credentials = {
      userid: USER_ID,
      password: PASSWORD,
      auth_scheme: 'plain',
      v: '1.1',
      format: 'text',
    };
  }

  encodeMessage(message) {
    return encodeURIComponent(message);
  }

  async requestOTP(payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000); // timeout after 5 sec

    const resp = await fetch(payload.url, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return await resp.text();
  }

  /**
   * Sends OTP to the provided phone number
   * @param {Object} data - Contains phone and otp
   * @returns {Promise} - Response from the API
   */
  async sendOTP(data) {
    try {
      const encodedMsg = this.encodeMessage(
        `OTP Message
        
${data.otp} is your One Time Password for the MEME Machao. Please keep your login details confidential.
        
Team Red FM`
      );
      const otpSend = {
        method: 'GET',
        url: `https://enterprise.smsgupshup.com/GatewayAPI/rest?userid=${this.credentials.userid}&password=${this.credentials.password}&send_to=${data.phone}&method=SendMessage&msg=${encodedMsg}&msg_type=TEXT&&auth_scheme=${this.credentials.auth_scheme}&v=${this.credentials.v}&format=${this.credentials.format}`,
      };

      await this.requestOTP(otpSend);
      return true;
    } catch (error) {
      logger.error('Error while sending OTP', { error });
      throw error;
    }
  }
}

// Create instance and export methods
const smsService = new SMSService();

module.exports = {
  sendOTP: (data) => smsService.sendOTP(data),
};
