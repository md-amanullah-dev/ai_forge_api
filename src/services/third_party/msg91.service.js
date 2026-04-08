const axios = require('axios');

const ENV = require('@/config/env');

const { MessageCode } = require('@/types');

/**
 * MSG91 SMS Service Class
 */
class Msg91SMSService {
  constructor() {
    this.config = {
      apiUrl: ENV.MSG91.API_URL || 'https://api.msg91.com/api/v5/flow',
      authKey: ENV.MSG91.AUTH_KEY,
      senderId: ENV.MSG91.SENDER_ID,
      defaultTemplateId: ENV.MSG91.DEFAULT_TEMPLATE_ID,
      otpTemplateId: ENV.MSG91.OTP_TEMPLATE_ID,
    };
  }

  /**
   * Validate mobile number
   * @param {string} mobile - Mobile number
   * @returns {string} - Cleaned mobile number
   * @private
   */
  _cleanMobileNumber(mobile) {
    if (!mobile) {
      throw new Error('Mobile number is required');
    }
    return mobile.toString().replace(/\D/g, '');
  }

  /**
   * Build payload for MSG91 API
   * @param {Object} params - Parameters
   * @returns {Object} - API payload
   * @private
   */
  _buildPayload(params) {
    const { templateId, mobile, variables = {} } = params;
    const mobileNumber = this._cleanMobileNumber(mobile);

    return {
      flow_id: templateId || this.config.defaultTemplateId,
      sender: this.config.senderId,
      mobiles: mobileNumber,
      ...variables,
    };
  }

  /**
   * Build API headers
   * @returns {Object} - API headers
   * @private
   */
  _buildHeaders() {
    return {
      'Content-Type': 'application/json',
      authkey: this.config.authKey,
    };
  }

  /**
   * Handle API response
   * @param {Object} response - Axios response
   * @returns {Object} - Formatted response
   * @private
   */
  _handleResponse(response) {
    if (response.data && response.data.type === 'success') {
      return {
        status: 1,
        messageCode: MessageCode.SUCCESS,
        message: 'SMS sent successfully',
        payload: response.data,
      };
    }

    return {
      status: 0,
      messageCode: MessageCode.UNPROCESSABLE_ENTITY,
      message: 'Failed to send SMS',
      payload: response.data || {},
    };
  }

  /**
   * Handle error response
   * @param {Error} error - Error object
   * @returns {Object} - Error response
   * @private
   */
  _handleError(error) {
    console.error('MSG91 SMS Service Error:', error);

    return {
      status: 0,
      messageCode: MessageCode.INTERNAL_SERVER_ERROR,
      message: 'Error while sending SMS',
      payload: { error: error.message },
    };
  }

  /**
   * Send SMS using MSG91 Flow API
   * @param {string} params.mobile - Mobile number with country code
   * @param {string} [params.templateId] - MSG91 template ID
   * @param {Object} [params.variables] - Template variables
   * @returns {Promise<Object>}
   */
  async sendSMS({ mobile, templateId, variables = {} }) {
    try {
      const payload = this._buildPayload({ mobile, templateId, variables });
      const headers = this._buildHeaders();

      const response = await axios({
        method: 'POST',
        url: this.config.apiUrl,
        headers,
        data: JSON.stringify(payload),
      });

      return this._handleResponse(response);
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Send OTP SMS using MSG91 template
   * @param {string} params.mobile - Mobile number with country code
   * @param {string} params.otp - OTP code
   * @param {string} params.eventname - Event name
   * @returns {Promise<Object>}
   */
  async sendOTP({ mobile, otp, eventname }) {
    return this.sendSMS({
      mobile,
      templateId: this.config.otpTemplateId,
      variables: {
        otp,
        eventname,
      },
    });
  }

  /**
   * Send SMS with custom template
   * @param {string} params.mobile - Mobile number
   * @param {string} params.templateId - Template ID
   * @param {Object} params.variables - Template variables
   * @returns {Promise<Object>}
   */
  async sendWithTemplate({ mobile, templateId, variables }) {
    return this.sendSMS({
      mobile,
      templateId,
      variables,
    });
  }

  /**
   * Send SMS with default template
   * @param {string} params.mobile - Mobile number
   * @param {Object} params.variables - Template variables
   * @returns {Promise<Object>}
   */
  async sendWithDefaultTemplate({ mobile, variables }) {
    return this.sendSMS({
      mobile,
      templateId: this.config.defaultTemplateId,
      variables,
    });
  }
}

// Create singleton instance
const msg91Service = new Msg91SMSService();

module.exports = {
  Msg91SMSService,
  sendMsg91SMS: (params) => msg91Service.sendSMS(params),
  sendMsg91OTPSMS: (params) => msg91Service.sendOTP(params),
};
