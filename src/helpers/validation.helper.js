// Validation utilities for common formats and a lightweight rule engine
const { MessageCode } = require('@/types/enums');

const DB = require('@/utils/dbFunctions.util');

/**
 * Collection of small validation helpers and a simple rule-based validator.
 * Rules are provided as a pipe-delimited string per field, e.g.:
 *  name: "required|min-length:3|max-length:50|label:Full Name"
 */
class ValidationHelper {
  // region: private helpers
  // Commonly used patterns (private class fields)
  static #phoneRegex = /^\(?([0-9]{3})\)?[-. ]?([0-9]{3})[-. ]?([0-9]{4})$/;
  static #emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
  static #corporateEmailRegex =
    /^[a-zA-Z0-9._%+-]+@(?!gmail.com)(?!yahoo.com)(?!hotmail.com)(?!yahoo.co.in)(?!aol.com)(?!live.com)(?!outlook.com)[a-zA-Z0-9_-]+.[a-zA-Z0-9-.]{2,61}$/;
  static #uuidRegex = /^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|[0-9a-fA-F]{32})$/;
  static #slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  static #alphaRegex = /^[A-Za-z]+$/;
  static #alphanumericRegex = /^[A-Za-z0-9]+$/;
  // endregion

  /**
   * Check US-like phone numbers with optional separators.
   * @param {string|number} inputtxt
   * @returns {boolean}
   */
  static isValidPhone(inputtxt) {
    return ValidationHelper.#phoneRegex.test(inputtxt.toString());
  }

  /**
   * Basic email format check.
   * @param {string} inputtxt
   * @returns {boolean}
   */
  static isValidEmail(inputtxt) {
    return ValidationHelper.#emailRegex.test(inputtxt);
  }

  /**
   * Validate URL using WHATWG URL constructor.
   * @param {string} string
   * @returns {boolean}
   */
  static isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * Email that is not from common public providers.
   * @param {string} inputtxt
   * @returns {boolean}
   */
  static isValidCorporateEmail(inputtxt) {
    return ValidationHelper.#corporateEmailRegex.test(inputtxt);
  }

  /**
   * Accept booleans, 0/1, and string equivalents.
   * @param {unknown} value
   * @returns {boolean}
   */
  static isBooleanLike(value) {
    if (typeof value === 'boolean') return true;
    if (typeof value === 'number') return value === 0 || value === 1;
    if (typeof value === 'string') {
      const v = value.toLowerCase();
      return v === 'true' || v === 'false' || v === '0' || v === '1';
    }
    return false;
  }

  /**
   * Convert to number or return null when NaN.
   * @param {unknown} value
   * @returns {number|null}
   */
  static toNumber(value) {
    const n = Number(value);
    return Number.isNaN(n) ? null : n;
  }

  /**
   * Parse a date-like input into Date or null when invalid.
   * @param {unknown} input
   * @returns {Date|null}
   */
  static parseDate(input) {
    if (input instanceof Date) return input;
    const ts = Date.parse(input);
    if (Number.isNaN(ts)) return null;
    return new Date(ts);
  }

  /**
   * Core rule-based validator. Returns early on first failure with message.
   * Supported rule forms include:
   *  required | int | float | phone | email | company-email | url
   *  min:x | max:x | min-length:x | max-length:x
   *  values:a,b,c | not-in:a,b,c | between:min,max | boolean | alpha | alphanumeric | uuid | slug
   *  date | before:YYYY-MM-DD | after:YYYY-MM-DD
   *  required_if:otherField,expectedValue
   *  exists:table.column (checks DB) | unique (uses tableName and where)
   * You can also embed label:Custom Label and message:Override message.
   * @param {Object} data
   * @param {Object<string,string>} rulesParam
   * @param {string} tableName
   * @param {string|number} [where=1]
   * @param {('create'|'update'|string)} [action='']
   * @returns {Promise<{error: string, message: string}|undefined>}
   */
  static async validate(data, rulesParam, tableName, where = 1, action = '') {
    let rulesObj = {};
    if (!rulesParam) {
      rulesObj = this.rules;
    } else {
      rulesObj = rulesParam;
    }
    if (Object.keys(rulesObj).length == 0) return { error: MessageCode.VALIDATION_ERROR, message: 'Validation process failed!' };

    let rulesObjArr = Object.keys(rulesObj);
    for (let o = 0; o < rulesObjArr.length; o++) {
      let item = rulesObjArr[o];
      let ruleArr = rulesObj[item].split('|');
      let label = item.charAt(0).toUpperCase() + item.slice(1);
      let message = '';
      // Allow rule-level overrides for label and message
      ruleArr.forEach((r) => {
        if (r.includes('label:')) {
          label = r.substring(6, r.length);
        } else if (r.includes('message:')) {
          message = r.substring(8, r.length);
        }
      });
      for (let i = 0; i < ruleArr.length; i++) {
        let rule = ruleArr[i];
        let r = rule;
        let value = '';
        // Split rules like "min:3" => r=min, value=3
        if (rule.includes(':')) {
          let rr = rule.split(':');
          r = rr[0];
          value = rr[1];
        }
        switch (r) {
          case 'required':
            if (action != 'update') {
              if (!Object.keys(data).includes(item) || data[item] == '' || data[item] == null || typeof data[item] == 'undefined') {
                if (message == '') message = label ? `Invalid ${label}` : 'This field is required';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'int':
            if (Object.keys(data).includes(item)) {
              if (!Number.isInteger(parseInt(data[item]))) {
                if (message == '') message = label ? `Invalid ${label}` : 'Value must be an integer';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'float':
            if (Object.keys(data).includes(item)) {
              if (parseFloat(data[item]) == 'NaN') {
                if (message == '') message = label ? `Invalid ${label}` : 'Value must be a valid number';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'phone':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.isValidPhone(data[item])) {
                if (message == '') message = label ? `Invalid ${label}` : 'Invalid phone number';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'email':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.isValidEmail(data[item])) {
                if (message == '') message = label ? `Invalid ${label}` : 'Invalid email address';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'company-email':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.isValidCorporateEmail(data[item])) {
                if (message == '') message = label ? `Invalid ${label}` : 'Invalid corporate email';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'url':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.isValidUrl(data[item])) {
                if (message == '') message = label ? `Invalid ${label}` : 'Invalid URL';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'min':
            if (Object.keys(data).includes(item)) {
              if (parseFloat(data[item]) < value) {
                if (message == '') message = label ? `${label} must be at least ${value}` : `Value must be at least ${value}`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'max':
            if (Object.keys(data).includes(item)) {
              if (parseFloat(data[item]) > value) {
                if (message == '') message = label ? `${label} must not exceed ${value}` : `Value must not exceed ${value}`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'min-length':
            if (Object.keys(data).includes(item)) {
              if (data[item].length < value) {
                if (message == '')
                  message = label ? `${label} must be at least ${value} characters` : `Value must be at least ${value} characters`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'max-length':
            if (Object.keys(data).includes(item)) {
              if (data[item].length > value) {
                if (message == '')
                  message = label ? `${label} must not exceed ${value} characters` : `Value must not exceed ${value} characters`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'values':
            if (Object.keys(data).includes(item)) {
              if (!value.split(',').includes(data[item].toString())) {
                if (message == '') message = label ? `${label} must be one of: ${value}` : `Value must be one of: ${value}`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'not-in':
            if (Object.keys(data).includes(item)) {
              if (value.split(',').includes(data[item].toString())) {
                if (message == '') message = label ? `${label} must not be: ${value}` : `Value must not be: ${value}`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'json-object':
            if (Object.keys(data).includes(item)) {
              try {
                const parsed = JSON.parse(data[item]);
                if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
                  throw new Error('Must be a JSON object');
                }
              } catch (error) {
                if (message == '') message = label ? `Invalid ${label}` : 'Value must be a valid JSON object';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'json-array':
            if (Object.keys(data).includes(item)) {
              try {
                const parsed = JSON.parse(data[item]);
                if (!Array.isArray(parsed)) {
                  throw new Error('Must be a JSON array');
                }
              } catch (error) {
                if (message == '') message = label ? `Invalid ${label}` : 'Value must be a valid JSON array';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'between': {
            if (Object.keys(data).includes(item)) {
              const parts = value.split(',');
              const min = ValidationHelper.toNumber(parts[0]);
              const max = ValidationHelper.toNumber(parts[1]);
              const num = ValidationHelper.toNumber(data[item]);
              if (min === null || max === null || num === null || num < min || num > max) {
                if (message == '')
                  message = label
                    ? `${label} must be between ${parts[0]} and ${parts[1]}`
                    : `Value must be between ${parts[0]} and ${parts[1]}`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          }
          case 'boolean':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.isBooleanLike(data[item])) {
                if (message == '') message = label ? `${label} must be true or false` : 'Value must be true or false';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'alpha':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.#alphaRegex.test(String(data[item]))) {
                if (message == '') message = label ? `${label} must contain only letters` : 'Value must contain only letters';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'alphanumeric':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.#alphanumericRegex.test(String(data[item]))) {
                if (message == '')
                  message = label ? `${label} must contain only letters and numbers` : 'Value must contain only letters and numbers';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'uuid':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.#uuidRegex.test(String(data[item]))) {
                if (message == '') message = label ? `Invalid ${label}` : 'Invalid UUID format';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'slug':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.#slugRegex.test(String(data[item]))) {
                if (message == '') message = label ? `Invalid ${label}` : 'Invalid slug format';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'date':
            if (Object.keys(data).includes(item)) {
              if (!ValidationHelper.parseDate(data[item])) {
                if (message == '') message = label ? `Invalid ${label}` : 'Invalid date format';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'before':
            if (Object.keys(data).includes(item)) {
              const d = ValidationHelper.parseDate(data[item]);
              const cmp = ValidationHelper.parseDate(value);
              if (!d || !cmp || d.getTime() >= cmp.getTime()) {
                if (message == '') message = label ? `Invalid ${label}` : `Date must be before ${value}`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'after':
            if (Object.keys(data).includes(item)) {
              const d = ValidationHelper.parseDate(data[item]);
              const cmp = ValidationHelper.parseDate(value);
              if (!d || !cmp || d.getTime() <= cmp.getTime()) {
                if (message == '') message = label ? `Invalid ${label}` : `Date must be after ${value}`;
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          case 'required_if': {
            const parts = value.split(',');
            const otherField = parts[0];
            const expected = parts.slice(1).join(',');
            const otherPresent = Object.prototype.hasOwnProperty.call(data, otherField);
            const matches = otherPresent && String(data[otherField]) == expected;
            if (matches) {
              if (!Object.keys(data).includes(item) || data[item] == '' || data[item] == null || typeof data[item] == 'undefined') {
                if (message == '') message = label ? `${label} is required` : 'This field is required';
                return { error: MessageCode.VALIDATION_ERROR, message };
              }
            }
            break;
          }
          case 'exists': {
            if (Object.keys(data).includes(item)) {
              const [tbl, col] = value.split('.');
              if (!tbl || !col) {
                if (message == '') message = label ? `Invalid ${label}` : 'Validation configuration error';
                return { error: MessageCode.DUPLICATE_ERROR, message };
              }
              let rs = await DB.execute(`SELECT 1 FROM ${tbl} WHERE ${col} = '${data[item]}' AND ${where} LIMIT 1`);
              if (rs.error || rs.length == 0) {
                if (message == '') message = label ? `Invalid ${label}` : 'The specified value does not exist';
                return { error: MessageCode.DUPLICATE_ERROR, message };
              }
            }
            break;
          }
          case 'unique':
            let res = await DB.execute(`SELECT * FROM ${tableName} WHERE ${item} = '${data[item]}' AND ${where}`);
            if (!res.error && res.length > 0) {
              if (message == '') message = label ? `${label} already exists!` : 'This value already exists!';
              return { error: MessageCode.DUPLICATE_ERROR, message };
            }
            break;
        }
      }
    }
  }

  /**
   * Validate using model-level metadata (rules, tableName, key).
   * Mirrors the style of other static helpers.
   *
   * @param {Function} ModelClass - Model class with static tableName, key, rules
   * @param {Object} data - Payload to validate
   * @param {('create'|'update')} action - Operation type
   * @param {string} [whereExtra='1'] - Extra WHERE filter (soft-delete, tenant, etc.)
   */
  static async validateByModel(ModelClass, data, action = 'create', whereExtra = '1') {
    const tableName = ModelClass.tableName;
    const key = ModelClass.key || 'ID';
    const rules = ModelClass.rules || {};

    let where = whereExtra || '1';
    if (action === 'update' && data && Object.prototype.hasOwnProperty.call(data, key) && data[key] != null) {
      where = `${where} AND ${key} != ${data[key]}`;
    }

    return ValidationHelper.validate(data, rules, tableName, where, action);
  }
}

const isValidPhone = ValidationHelper.isValidPhone.bind(ValidationHelper);
const isValidEmail = ValidationHelper.isValidEmail.bind(ValidationHelper);
const isValidUrl = ValidationHelper.isValidUrl.bind(ValidationHelper);
const isValidCorporateEmail = ValidationHelper.isValidCorporateEmail.bind(ValidationHelper);
const validate = ValidationHelper.validate.bind(ValidationHelper);
const validateByModel = ValidationHelper.validateByModel.bind(ValidationHelper);

module.exports = {
  ValidationHelper,
  isValidPhone,
  isValidEmail,
  isValidUrl,
  isValidCorporateEmail,
  validate,
  validateByModel,
};
