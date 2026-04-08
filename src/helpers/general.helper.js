const crypto = require('node:crypto');

const jwt = require('jsonwebtoken');
const moment = require('moment');

// Import ENV for internal use
const { validSource } = require('@/config/constants');
const constants = require('@/config/constants');
const ENV = require('@/config/env');

/**
 * General utility functions for common operations
 */
class GeneralHelper {
  /**
   * Generate a random string of specified length
   * @param {number} length - Length of the random string
   * @param {string} charset - Character set to use (default: alphanumeric)
   * @returns {string} Random string
   */
  static generateRandomString(length = 10, charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
    let result = '';
    for (let i = 0; i < length; i++) {
      result += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return result;
  }

  /**
   * Generate a random number with specified length
   * @param {number} length - Length of the random number
   * @returns {string} Random number as a string, padded with zeros if necessary
   */
  static generateRandomNumber(length) {
    const max = Math.pow(10, length);
    return String(crypto.randomInt(0, max)).padStart(length, '0');
  }

  /**
   * Generates a unique order ID in the format "OR-YYYY-NXXXXX"
   * where YYYY is the current year and XXXXX is a 5-digit random number
   * @returns {string} Unique order ID
   */
  static generateOrderId() {
    const year = new Date().getFullYear();
    const randomPart = this.generateRandomNumber(5);

    return `OR-${year}-N${randomPart}`;
  }

  /**
   * Generates a unique source ID in the format "SC-YYYY-EVTXXXX"
   * where YYYY is the current year and XXXX is a 3-digit random number
   * @param {string} prefix - Prefix for the source ID (default: 'SC')
   * @returns {string} Unique source ID
   */
  static generateSourceId(prefix = 'SC') {
    const year = new Date().getFullYear();
    const randomPart = this.generateRandomNumber(3);

    return `${prefix}-${year}-EVT${randomPart}`;
  }

  /**
   * Generate a UUID v4
   * @returns {string} UUID v4 string
   */
  static generateUUID() {
    return crypto.randomUUID();
  }

  /**
   * Generate a secure random token
   * @param {number} length - Length of the token in bytes
   * @returns {string} Hex encoded random token
   */
  static generateSecureToken(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Hash a string using SHA-256
   * @param {string} input - String to hash
   * @returns {string} SHA-256 hash
   */
  static hashString(input) {
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  /**
   * Hash a string using HMAC-SHA-256
   * @param {string} input - String to hash
   * @param {string} secret - Secret key
   * @returns {string} HMAC-SHA-256 hash
   */
  static hmacString(input, secret) {
    return crypto.createHmac('sha256', secret).update(input).digest('hex');
  }

  /**
   * Clean and sanitize string input
   * @param {string} str - String to clean
   * @returns {string} Cleaned string
   */
  static cleanString(str) {
    if (typeof str !== 'string') return str;
    return str
      .replace(/(<([^>]+)>)/gi, '') // Remove HTML tags
      .replace(/[^\w\s-]/g, '') // Remove special characters except word chars, spaces, and hyphens
      .trim()
      .replace(/\s+/g, ' '); // Replace multiple spaces with single space
  }

  /**
   * Slugify a string for URLs
   * @param {string} str - String to slugify
   * @returns {string} Slugified string
   */
  static slugify(str) {
    if (typeof str !== 'string') return '';
    return str
      .toLowerCase()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
      .trim('-'); // Remove leading/trailing hyphens
  }

  /**
   * Capitalize first letter of each word
   * @param {string} str - String to capitalize
   * @returns {string} Capitalized string
   */
  static capitalizeWords(str) {
    if (typeof str !== 'string') return str;
    return str.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
  }

  /**
   * Convert string to camelCase
   * @param {string} str - String to convert
   * @returns {string} CamelCase string
   */
  static toCamelCase(str) {
    if (typeof str !== 'string') return str;
    return str.replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => (index === 0 ? word.toLowerCase() : word.toUpperCase())).replace(/\s+/g, '');
  }

  /**
   * Convert string to kebab-case
   * @param {string} str - String to convert
   * @returns {string} Kebab-case string
   */
  static toKebabCase(str) {
    if (typeof str !== 'string') return str;
    return str
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .replace(/\s+/g, '-')
      .toLowerCase();
  }

  /**
   * Convert string to snake_case
   * @param {string} str - String to convert
   * @returns {string} Snake_case string
   */
  static toSnakeCase(str) {
    if (typeof str !== 'string') return str;
    return str
      .replace(/([a-z])([A-Z])/g, '$1_$2')
      .replace(/\s+/g, '_')
      .toLowerCase();
  }

  /**
   * Check if string is a valid email
   * @param {string} email - Email to validate
   * @returns {boolean} True if valid email
   */
  static isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Check if string is a valid phone number
   * @param {string} phone - Phone number to validate
   * @returns {boolean} True if valid phone number
   */
  static isValidPhone(phone) {
    const cleaned = phone.replace(/[\s\-\(\)]/g, '');
    const phoneRegex = /^[\+]?[1-9]\d{9,14}$/;
    return phoneRegex.test(cleaned);
  }

  /**
   * Check if string is a valid username
   * @param {string} username - Username to validate
   * @returns {boolean} True if valid username
   */
  static isValidUsername(username) {
    const regex = /^[a-zA-Z](?!.*[_.]{2})[a-zA-Z0-9._]{4,18}[a-zA-Z0-9]$/;
    return regex.test(username);
  }

  /**
   * Check if string is a valid password
   * @param {string} password - Password to validate
   * @returns {boolean} True if valid password
   */
  static isValidPassword(password) {
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    return passwordRegex.test(password);
  }

  /**
   * Check if string is a valid URL
   * @param {string} url - URL to validate
   * @param {boolean} strict - Enable strict URL validation
   * @returns {boolean} True if valid URL
   */
  static isValidURL(url, strict = true) {
    try {
      const testUrl = strict ? new URL(url) : new URL(url.startsWith('http://') || url.startsWith('https://') ? url : `https://${url}`);

      if (strict) return testUrl.protocol === 'http:' || testUrl.protocol === 'https:';

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validate date string format (YYYY-MM-DD)
   * @param {string} date - Date string to validate
   * @returns {boolean} True if valid date format
   */
  static isValidDate(date) {
    if (!date || typeof date !== 'string') return false;

    // Check if date matches YYYY-MM-DD format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) return false;

    // Check if it's a valid date
    const parsedDate = new Date(date);
    return parsedDate instanceof Date && !isNaN(parsedDate) && parsedDate.toISOString().split('T')[0] === date;
  }

  /**
   * Format phone number
   * @param {string} phone - Phone number to format
   * @param {string} format - Format type ('dash', 'space', 'dots', 'parentheses')
   * @returns {string} Formatted phone number
   */
  static formatPhone(phone, format = 'dash') {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length !== 10) return phone;

    const area = cleaned.slice(0, 3);
    const exchange = cleaned.slice(3, 6);
    const number = cleaned.slice(6);

    switch (format) {
      case 'dash':
        return `${area}-${exchange}-${number}`;
      case 'space':
        return `${area} ${exchange} ${number}`;
      case 'dots':
        return `${area}.${exchange}.${number}`;
      case 'parentheses':
        return `(${area}) ${exchange}-${number}`;
      default:
        return phone;
    }
  }

  /**
   * Format currency
   * @param {number} amount - Amount to format
   * @param {string} currency - Currency code (default: 'USD')
   * @param {string} locale - Locale (default: 'en-US')
   * @param {boolean} toMinorUnit - Convert to minor unit (default: false)
   * @returns {string} Formatted currency
   */
  static formatCurrency(amount, currency = 'USD', locale = 'en-US', toMinorUnit = false) {
    const formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
    });

    // Number of decimal places for the currency
    const fractionDigits = formatter.resolvedOptions().maximumFractionDigits;

    if (toMinorUnit) {
      // Convert to smallest unit (cents, paise, etc.)
      return Math.round(Number(amount) * Math.pow(10, fractionDigits));
    }

    // Normal formatted output
    return formatter.format(amount);
  }

  /**
   * Format number with commas
   * @param {number} num - Number to format
   * @param {string} locale - Locale (default: 'en-US')
   * @returns {string} Formatted number
   */
  static formatNumber(num, locale = 'en-US') {
    return new Intl.NumberFormat(locale).format(num);
  }

  /**
   * Format date
   * @param {Date|string|number} date - Date to format
   * @param {string} format - Format string (default: 'YYYY-MM-DD')
   * @returns {string} Formatted date
   */
  static formatDate(date, format = 'YYYY-MM-DD') {
    return moment(date).format(format);
  }

  /**
   * Get time ago string
   * @param {Date|string|number} date - Date to compare
   * @returns {string} Time ago string
   */
  static getTimeAgo(date) {
    return moment(date).fromNow();
  }

  /**
   * Check if date is today
   * @param {Date|string|number} date - Date to check
   * @returns {boolean} True if date is today
   */
  static isToday(date) {
    return moment(date).isSame(moment(), 'day');
  }

  /**
   * Check if date is yesterday
   * @param {Date|string|number} date - Date to check
   * @returns {boolean} True if date is yesterday
   */
  static isYesterday(date) {
    return moment(date).isSame(moment().subtract(1, 'day'), 'day');
  }

  /**
   * Check if date is tomorrow
   * @param {Date|string|number} date - Date to check
   * @returns {boolean} True if date is tomorrow
   */
  static isTomorrow(date) {
    return moment(date).isSame(moment().add(1, 'day'), 'day');
  }

  /**
   * Get start of day
   * @param {Date|string|number} date - Date to get start of day for
   * @returns {Date} Start of day
   */
  static getStartOfDay(date) {
    return moment(date).startOf('day').toDate();
  }

  /**
   * Get end of day
   * @param {Date|string|number} date - Date to get end of day for
   * @returns {Date} End of day
   */
  static getEndOfDay(date) {
    return moment(date).endOf('day').toDate();
  }

  /**
   * Add days to date
   * @param {Date|string|number} date - Base date
   * @param {number} days - Number of days to add
   * @returns {Date} New date
   */
  static addDays(date, days) {
    return moment(date).add(days, 'days').toDate();
  }

  /**
   * Subtract days from date
   * @param {Date|string|number} date - Base date
   * @param {number} days - Number of days to subtract
   * @returns {Date} New date
   */
  static subtractDays(date, days) {
    return moment(date).subtract(days, 'days').toDate();
  }

  /**
   * Get difference between dates in days
   * @param {Date|string|number} date1 - First date
   * @param {Date|string|number} date2 - Second date
   * @returns {number} Difference in days
   */
  static getDaysDifference(date1, date2) {
    return moment(date1).diff(moment(date2), 'days');
  }

  /**
   * Deep clone an object
   * @param {any} obj - Object to clone
   * @returns {any} Cloned object
   */
  static deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (obj instanceof Date) return new Date(obj.getTime());
    if (obj instanceof Array) return obj.map((item) => this.deepClone(item));
    if (typeof obj === 'object') {
      const cloned = {};
      for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
          cloned[key] = this.deepClone(obj[key]);
        }
      }
      return cloned;
    }
    return obj;
  }

  /**
   * Merge objects deeply
   * @param {object} target - Target object
   * @param {...object} sources - Source objects
   * @returns {object} Merged object
   */
  static deepMerge(target, ...sources) {
    if (!sources.length) return target;
    const source = sources.shift();

    if (this.isObject(target) && this.isObject(source)) {
      for (const key in source) {
        if (this.isObject(source[key])) {
          if (!target[key]) Object.assign(target, { [key]: {} });
          this.deepMerge(target[key], source[key]);
        } else {
          Object.assign(target, { [key]: source[key] });
        }
      }
    }

    return this.deepMerge(target, ...sources);
  }

  /**
   * Check if value is an object
   * @param {any} item - Item to check
   * @returns {boolean} True if object
   */
  static isObject(item) {
    return item && typeof item === 'object' && !Array.isArray(item);
  }

  /**
   * Get nested property value safely
   * @param {object} obj - Object to get property from
   * @param {string} path - Dot notation path
   * @param {any} defaultValue - Default value if property doesn't exist
   * @returns {any} Property value or default
   */
  static getNestedProperty(obj, path, defaultValue = undefined) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : defaultValue;
    }, obj);
  }

  /**
   * Set nested property value
   * @param {object} obj - Object to set property on
   * @param {string} path - Dot notation path
   * @param {any} value - Value to set
   */
  static setNestedProperty(obj, path, value) {
    const keys = path.split('.');
    const lastKey = keys.pop();
    const target = keys.reduce((current, key) => {
      if (!current[key] || typeof current[key] !== 'object') {
        current[key] = {};
      }
      return current[key];
    }, obj);
    target[lastKey] = value;
  }

  /**
   * Remove empty values from object
   * @param {object} obj - Object to clean
   * @returns {object} Cleaned object
   */
  static removeEmptyValues(obj) {
    const cleaned = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== null && value !== undefined && value !== '') {
        if (typeof value === 'object' && !Array.isArray(value)) {
          const cleanedNested = this.removeEmptyValues(value);
          if (Object.keys(cleanedNested).length > 0) {
            cleaned[key] = cleanedNested;
          }
        } else {
          cleaned[key] = value;
        }
      }
    }
    return cleaned;
  }

  /**
   * Pick specific properties from object
   * @param {object} obj - Source object
   * @param {string[]} keys - Keys to pick
   * @returns {object} Object with picked properties
   */
  static pick(obj, keys) {
    const picked = {};
    for (const key of keys) {
      if (key in obj) {
        picked[key] = obj[key];
      }
    }
    return picked;
  }

  /**
   * Omit specific properties from object
   * @param {object} obj - Source object
   * @param {string[]} keys - Keys to omit
   * @returns {object} Object without omitted properties
   */
  static omit(obj, keys) {
    const omitted = { ...obj };
    for (const key of keys) {
      delete omitted[key];
    }
    return omitted;
  }

  /**
   * Debounce function
   * @param {function} func - Function to debounce
   * @param {number} wait - Wait time in milliseconds
   * @param {boolean} immediate - Execute immediately
   * @returns {function} Debounced function
   */
  static debounce(func, wait, immediate = false) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        timeout = null;
        if (!immediate) func(...args);
      };
      const callNow = immediate && !timeout;
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
      if (callNow) func(...args);
    };
  }

  /**
   * Throttle function
   * @param {function} func - Function to throttle
   * @param {number} limit - Time limit in milliseconds
   * @returns {function} Throttled function
   */
  static throttle(func, limit) {
    let inThrottle;
    return function executedFunction(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => (inThrottle = false), limit);
      }
    };
  }

  /**
   * Sleep for specified milliseconds
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise} Promise that resolves after sleep
   */
  static sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Retry function with exponential backoff
   * @param {function} fn - Function to retry
   * @param {number} retries - Number of retries
   * @param {number} delay - Initial delay in milliseconds
   * @returns {Promise} Promise that resolves with function result
   */
  static async retry(fn, retries = 3, delay = 1000) {
    try {
      return await fn();
    } catch (error) {
      if (retries > 0) {
        await this.sleep(delay);
        return this.retry(fn, retries - 1, delay * 2);
      }
      throw error;
    }
  }

  /**
   * Check if value is empty
   * @param {any} value - Value to check
   * @returns {boolean} True if empty
   */
  static isEmpty(value) {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
  }

  /**
   * Check if value is not empty
   * @param {any} value - Value to check
   * @returns {boolean} True if not empty
   */
  static isNotEmpty(value) {
    return !this.isEmpty(value);
  }

  /**
   * Generate a random integer between min and max (inclusive)
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number} Random integer
   */
  static randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * Generate a random float between min and max
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number} Random float
   */
  static randomFloat(min, max) {
    return Math.random() * (max - min) + min;
  }

  /**
   * Shuffle array
   * @param {Array} array - Array to shuffle
   * @returns {Array} Shuffled array
   */
  static shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * Get random item from array
   * @param {Array} array - Array to get item from
   * @returns {any} Random item
   */
  static getRandomItem(array) {
    return array[Math.floor(Math.random() * array.length)];
  }

  /**
   * Remove duplicates from array
   * @param {Array} array - Array to remove duplicates from
   * @returns {Array} Array without duplicates
   */
  static removeDuplicates(array) {
    return [...new Set(array)];
  }

  /**
   * Group array by key
   * @param {Array} array - Array to group
   * @param {string|function} key - Key to group by
   * @returns {object} Grouped object
   */
  static groupBy(array, key) {
    return array.reduce((groups, item) => {
      const group = typeof key === 'function' ? key(item) : item[key];
      groups[group] = groups[group] || [];
      groups[group].push(item);
      return groups;
    }, {});
  }

  /**
   * Sort array by key
   * @param {Array} array - Array to sort
   * @param {string} key - Key to sort by
   * @param {string} order - Sort order ('asc' or 'desc')
   * @returns {Array} Sorted array
   */
  static sortBy(array, key, order = 'asc') {
    return [...array].sort((a, b) => {
      const aVal = a[key];
      const bVal = b[key];
      if (order === 'desc') {
        return bVal > aVal ? 1 : bVal < aVal ? -1 : 0;
      }
      return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
    });
  }

  /**
   * Chunk array into smaller arrays
   * @param {Array} array - Array to chunk
   * @param {number} size - Chunk size
   * @returns {Array} Array of chunks
   */
  static chunk(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * Flatten nested array
   * @param {Array} array - Array to flatten
   * @param {number} depth - Flattening depth
   * @returns {Array} Flattened array
   */
  static flatten(array, depth = 1) {
    return array.reduce((flat, item) => {
      return flat.concat(Array.isArray(item) && depth > 0 ? this.flatten(item, depth - 1) : item);
    }, []);
  }

  /**
   * Get unique values from array
   * @param {Array} array - Array to get unique values from
   * @returns {Array} Array of unique values
   */
  static unique(array) {
    return [...new Set(array)];
  }

  /**
   * Get intersection of two arrays
   * @param {Array} array1 - First array
   * @param {Array} array2 - Second array
   * @returns {Array} Intersection array
   */
  static intersection(array1, array2) {
    return array1.filter((value) => array2.includes(value));
  }

  /**
   * Get difference of two arrays
   * @param {Array} array1 - First array
   * @param {Array} array2 - Second array
   * @returns {Array} Difference array
   */
  static difference(array1, array2) {
    return array1.filter((value) => !array2.includes(value));
  }

  /**
   * Get union of two arrays
   * @param {Array} array1 - First array
   * @param {Array} array2 - Second array
   * @returns {Array} Union array
   */
  static union(array1, array2) {
    return [...new Set([...array1, ...array2])];
  }

  /**
   * Generate JWT token with payload and options
   * @param {object} payload - JWT payload
   * @param {object} options - JWT options (expiresIn, issuer, etc.)
   * @returns {string} JWT token
   */
  static generateJWT(payload, options = {}) {
    const defaultOptions = {
      expiresIn: '1d',
      issuer: constants.APP_NAME,
      ...options,
    };
    return jwt.sign(payload, ENV.JWT.SECRET_KEY, defaultOptions);
  }

  /**
   * Verify JWT token
   * @param {string} token - JWT token to verify
   * @returns {object} Decoded payload or error object
   */
  static verifyJWT(token) {
    try {
      return { success: true, payload: jwt.verify(token, ENV.JWT.SECRET_KEY) };
    } catch (error) {
      return {
        success: false,
        error: error.name,
        message: error.message,
        expired: error.name === 'TokenExpiredError',
      };
    }
  }

  /**
   * Decode JWT token without verification
   * @param {string} token - JWT token to decode
   * @returns {object} Decoded payload or null
   */
  static decodeJWT(token) {
    try {
      return jwt.decode(token, { complete: true });
    } catch (error) {
      return null;
    }
  }

  /**
   * Extract JWT token from Authorization header
   * @param {string} authHeader - Authorization header value
   * @param {string} scheme - Token scheme (default: 'Bearer')
   * @returns {string|null} Extracted token or null
   */
  static extractTokenFromHeader(authHeader, scheme = 'Bearer') {
    if (!authHeader || typeof authHeader !== 'string') return null;
    const parts = authHeader.split(' ');
    if (parts.length === 2 && parts[0] === scheme) {
      return parts[1];
    }
    return null;
  }

  /**
   * Generate refresh token
   * @param {number} length - Token length in bytes
   * @returns {string} Refresh token
   */
  static generateRefreshToken(length = 64) {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Check if JWT token is expired
   * @param {string} token - JWT token
   * @returns {boolean} True if expired
   */
  static isTokenExpired(token) {
    try {
      const decoded = jwt.decode(token);
      if (!decoded || !decoded.exp) return true;
      return Date.now() >= decoded.exp * 1000;
    } catch {
      return true;
    }
  }

  /**
   * Get token expiration time
   * @param {string} token - JWT token
   * @returns {Date|null} Expiration date or null
   */
  static getTokenExpiration(token) {
    try {
      const decoded = jwt.decode(token);
      if (!decoded || !decoded.exp) return null;
      return new Date(decoded.exp * 1000);
    } catch {
      return null;
    }
  }

  /**
   * Generate API key
   * @param {string} prefix - API key prefix
   * @param {number} length - Random part length
   * @returns {string} API key
   */
  static generateApiKey(prefix = 'ak', length = 32) {
    const randomPart = crypto.randomBytes(length).toString('hex');
    return `${prefix}_${randomPart}`;
  }

  /**
   * Hash password with salt
   * @param {string} password - Password to hash
   * @param {number} saltRounds - Salt rounds (default: 12)
   * @returns {string} Hashed password
   */
  static hashPassword(password, saltRounds = 12) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, saltRounds * 1000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
  }

  /**
   * Verify password against hash
   * @param {string} password - Password to verify
   * @param {string} hashedPassword - Stored hash
   * @returns {boolean} True if password matches
   */
  static verifyPassword(password, hashedPassword) {
    try {
      const [salt, hash] = hashedPassword.split(':');
      const verifyHash = crypto.pbkdf2Sync(password, salt, 12000, 64, 'sha512').toString('hex');
      return hash === verifyHash;
    } catch {
      return false;
    }
  }

  /**
   * Generate CSRF token
   * @param {string} sessionId - Session identifier
   * @param {string} secret - CSRF secret
   * @returns {string} CSRF token
   */
  static generateCSRFToken(sessionId, secret) {
    const timestamp = Date.now().toString();
    const data = `${sessionId}:${timestamp}`;
    const signature = crypto.createHmac('sha256', secret).update(data).digest('hex');
    return Buffer.from(`${data}:${signature}`).toString('base64');
  }

  /**
   * Verify CSRF token
   * @param {string} token - CSRF token to verify
   * @param {string} sessionId - Session identifier
   * @param {string} secret - CSRF secret
   * @param {number} maxAge - Maximum age in milliseconds (default: 1 hour)
   * @returns {boolean} True if valid
   */
  static verifyCSRFToken(token, sessionId, secret, maxAge = 3600000) {
    try {
      const decoded = Buffer.from(token, 'base64').toString();
      const [session, timestamp, signature] = decoded.split(':');

      if (session !== sessionId) return false;
      if (Date.now() - parseInt(timestamp) > maxAge) return false;

      const data = `${session}:${timestamp}`;
      const expectedSignature = crypto.createHmac('sha256', secret).update(data).digest('hex');
      return signature === expectedSignature;
    } catch {
      return false;
    }
  }

  /**
   * Generate rate limiting key
   * @param {string} identifier - User identifier (IP, user ID, etc.)
   * @param {string} action - Action being rate limited
   * @param {string} window - Time window (e.g., 'hour', 'minute')
   * @returns {string} Rate limiting key
   */
  static generateRateLimitKey(identifier, action = 'general', window = 'hour') {
    const timeWindow = moment().startOf(window).unix();
    return `rate_limit:${action}:${identifier}:${timeWindow}`;
  }

  /**
   * Generate session ID
   * @param {number} length - Session ID length
   * @returns {string} Session ID
   */
  static generateSessionId(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Get client IP address from request
   * @param {object} req - Express request object
   * @returns {string} Client IP address
   */
  static getClientIp(req) {
    return (
      req.headers['cf-connecting-ip'] ||
      req.headers['x-real-ip'] ||
      req.headers['x-forwarded-for']?.split(',')[0] ||
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress ||
      req.ip ||
      'unknown'
    );
  }

  /**
   * Parse User-Agent string
   * @param {string} userAgent - User-Agent header value
   * @returns {object} Parsed user agent information
   */
  static parseUserAgent(userAgent) {
    if (!userAgent) return { browser: 'unknown', os: 'unknown', device: 'unknown' };

    const browserRegex = /(Chrome|Firefox|Safari|Edge|Opera)\/?([\d.]+)/i;
    const osRegex = /(Windows|Mac|Linux|Android|iOS)/i;
    const deviceRegex = /(Mobile|Tablet|Desktop)/i;

    const browserMatch = userAgent.match(browserRegex);
    const osMatch = userAgent.match(osRegex);
    const deviceMatch = userAgent.match(deviceRegex);

    return {
      browser: browserMatch ? `${browserMatch[1]} ${browserMatch[2]}` : 'unknown',
      os: osMatch ? osMatch[1] : 'unknown',
      device: deviceMatch ? deviceMatch[1] : 'Desktop',
      raw: userAgent,
    };
  }

  /**
   * Sanitize request body
   * @param {object} body - Request body object
   * @param {string[]} allowedFields - Allowed field names
   * @returns {object} Sanitized body
   */
  static sanitizeRequestBody(body, allowedFields = []) {
    if (!body || typeof body !== 'object') return {};

    const sanitized = {};
    for (const field of allowedFields) {
      if (body.hasOwnProperty(field)) {
        sanitized[field] = body[field];
      }
    }
    return sanitized;
  }

  /**
   * Generate request ID
   * @param {string} prefix - Request ID prefix
   * @returns {string} Unique request ID
   */
  static generateRequestId(prefix = 'req') {
    const timestamp = Date.now().toString(36);
    const random = crypto.randomBytes(4).toString('hex');
    return `${prefix}_${timestamp}_${random}`;
  }

  /**
   * Validate request source
   * @param {string} source - Request source header
   * @param {string[]} validSources - Array of valid sources
   * @returns {boolean} True if valid source
   */
  static isValidSource(source, validSources = validSource) {
    return validSources.includes(source?.toLowerCase());
  }

  /**
   * Extract pagination parameters
   * @param {object} query - Query parameters
   * @param {number} defaultLimit - Default limit
   * @param {number} maxLimit - Maximum allowed limit
   * @returns {object} Pagination parameters
   */
  static extractPaginationParams(query, defaultLimit = 10, maxLimit = 100) {
    const page = Math.max(1, parseInt(query.page) || 1);
    const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit) || defaultLimit));
    const offset = (page - 1) * limit;

    return { page, limit, offset };
  }

  /**
   * Validate required fields in object
   * @param {object} obj - Object to validate
   * @param {string[]} requiredFields - Required field names
   * @returns {object} Validation result
   */
  static validateRequiredFields(obj, requiredFields) {
    const missing = [];
    const invalid = [];

    for (const field of requiredFields) {
      if (!obj.hasOwnProperty(field)) {
        missing.push(field);
      } else if (obj[field] === null || obj[field] === undefined || obj[field] === '') {
        invalid.push(field);
      }
    }

    return {
      isValid: missing.length === 0 && invalid.length === 0,
      missing,
      invalid,
      message:
        missing.length > 0 ? `Missing fields: ${missing.join(', ')}` : invalid.length > 0 ? `Invalid fields: ${invalid.join(', ')}` : null,
    };
  }

  /**
   * Transform database row to API response format
   * @param {object} row - Database row
   * @param {string[]} excludeFields - Fields to exclude
   * @returns {object} Transformed object
   */
  static transformDbRow(row, excludeFields = ['password', 'trashed_at']) {
    if (!row || typeof row !== 'object') return {};

    const transformed = { ...row };
    for (const field of excludeFields) {
      delete transformed[field];
    }

    // Convert timestamps to ISO strings
    for (const [key, value] of Object.entries(transformed)) {
      if (value instanceof Date) {
        transformed[key] = value.toISOString();
      }
    }

    return transformed;
  }

  /**
   * Generate database timestamp
   * @returns {string} MySQL compatible timestamp
   */
  static getCurrentTimestamp() {
    return moment().unix();
  }

  /**
   * Convert camelCase to snake_case for database
   * @param {object} obj - Object with camelCase keys
   * @returns {object} Object with snake_case keys
   */
  static camelToSnakeCase(obj) {
    if (!obj || typeof obj !== 'object') return obj;

    const converted = {};
    for (const [key, value] of Object.entries(obj)) {
      const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      converted[snakeKey] = value;
    }
    return converted;
  }

  /**
   * Convert snake_case to camelCase for API response
   * @param {object} obj - Object with snake_case keys
   * @returns {object} Object with camelCase keys
   */
  static snakeToCamelCase(obj) {
    if (!obj || typeof obj !== 'object') return obj;

    const converted = {};
    for (const [key, value] of Object.entries(obj)) {
      const camelKey = key.replace(/_([a-z])/g, (match, letter) => letter.toUpperCase());
      converted[camelKey] = value;
    }
    return converted;
  }

  /**
   * Generate unique filename
   * @param {string} originalName - Original filename
   * @param {string} prefix - Filename prefix
   * @returns {string} Unique filename
   */
  static generateUniqueFilename(originalName, prefix = '') {
    const timestamp = Date.now();
    const random = crypto.randomBytes(4).toString('hex');
    const extension = originalName.split('.').pop();
    const baseName = originalName.split('.').slice(0, -1).join('.');
    const cleanBaseName = baseName.replace(/[^a-zA-Z0-9]/g, '_');

    return prefix
      ? `${prefix}_${timestamp}_${random}_${cleanBaseName}.${extension}`
      : `${timestamp}_${random}_${cleanBaseName}.${extension}`;
  }

  /**
   * Validate file type
   * @param {string} filename - Filename to validate
   * @param {string[]} allowedTypes - Allowed file extensions
   * @returns {boolean} True if valid file type
   */
  static isValidFileType(filename, allowedTypes = ['jpg', 'jpeg', 'png', 'gif', 'pdf']) {
    if (!filename) return false;
    const extension = filename.split('.').pop()?.toLowerCase();
    return allowedTypes.includes(extension);
  }

  /**
   * Get file size in human readable format
   * @param {number} bytes - File size in bytes
   * @returns {string} Human readable file size
   */
  static formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Generate OTP (One Time Password)
   * @param {number} length - OTP length
   * @param {boolean} alphanumeric - Include letters
   * @returns {string} OTP
   */
  static generateOTP(length = 6, alphanumeric = false) {
    if (length <= 0) return '';

    const numericCharset = '0123456789';
    const alphaNumericCharset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

    const fullCharset = alphanumeric ? alphaNumericCharset : numericCharset;

    // First character must not be '0'
    const firstCharSet = alphanumeric
      ? fullCharset.replace(/^0/, '') // remove 0 if present
      : '123456789';

    let otp = '';

    // Generate first character
    otp += firstCharSet.charAt(Math.floor(Math.random() * firstCharSet.length));

    // Generate remaining characters
    for (let i = 1; i < length; i++) {
      otp += fullCharset.charAt(Math.floor(Math.random() * fullCharset.length));
    }

    return otp;
  }

  /**
   * Mask sensitive data
   * @param {string} data - Data to mask
   * @param {number} visibleStart - Visible characters at start
   * @param {number} visibleEnd - Visible characters at end
   * @param {string} maskChar - Masking character
   * @returns {string} Masked data
   */
  static maskSensitiveData(data, visibleStart = 2, visibleEnd = 2, maskChar = '*') {
    if (!data || data.length <= visibleStart + visibleEnd) return data;

    const start = data.substring(0, visibleStart);
    const end = data.substring(data.length - visibleEnd);
    const middle = maskChar.repeat(data.length - visibleStart - visibleEnd);

    return start + middle + end;
  }

  /**
   * Generate correlation ID for request tracing
   * @returns {string} Correlation ID
   */
  static generateCorrelationId() {
    return `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  }

  /**
   * Check if environment is production
   * @param {string} env - Environment variable
   * @returns {boolean} True if production
   */
  static isProduction(env = ENV.NODE_ENV) {
    return env === 'production';
  }

  /**
   * Check if environment is development
   * @param {string} env - Environment variable
   * @returns {boolean} True if development
   */
  static isDevelopment(env = ENV.NODE_ENV) {
    return env === 'development';
  }

  /**
   * Safe JSON parse with fallback
   * @param {string} jsonString - JSON string to parse
   * @param {any} fallback - Fallback value
   * @returns {any} Parsed JSON or fallback
   */
  static safeJsonParse(jsonString, fallback = null) {
    try {
      return JSON.parse(jsonString);
    } catch {
      return fallback;
    }
  }

  /**
   * Safe JSON stringify
   * @param {any} obj - Object to stringify
   * @param {any} fallback - Fallback value
   * @returns {string} JSON string or fallback
   */
  static safeJsonStringify(obj, fallback = '{}') {
    try {
      return JSON.stringify(obj);
    } catch {
      return fallback;
    }
  }

  /**
   * Create error object with consistent structure
   * @param {string} message - Error message
   * @param {string} code - Error code
   * @param {object} details - Additional error details
   * @returns {object} Error object
   */
  static createError(message, code = 'GENERAL_ERROR', details = {}) {
    return {
      error: true,
      message,
      code,
      details,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Validate and normalize phone number
   * @param {string} phone - Phone number
   * @param {string} countryCode - Country code (default: '+91')
   * @returns {object} Validation result with normalized number
   */
  static normalizePhoneNumber(phone, countryCode = '+91') {
    if (!phone) return { isValid: false, normalized: null };

    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');

    // Check if it's a valid 10-digit number
    if (digits.length === 10) {
      return {
        isValid: true,
        normalized: `${countryCode}${digits}`,
        local: digits,
      };
    }

    // Check if it already includes country code
    if (digits.length === 12 && digits.startsWith('91')) {
      return {
        isValid: true,
        normalized: `+${digits}`,
        local: digits.substring(2),
      };
    }

    return { isValid: false, normalized: null };
  }
}

module.exports = GeneralHelper;
