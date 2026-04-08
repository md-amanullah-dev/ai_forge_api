require('dotenv').config();

/**
 * Centralized Environment Configuration
 * All environment variables are handled in this single file
 */
const ENV = {
  // General Application Settings
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: process.env.PORT || 3000,

  // Cluster Configuration
  CLUSTER: {
    ENABLED: process.env.USE_CLUSTER === 'true',
  },

  // Logging Configuration
  LOGGING: {
    LEVEL: (process.env.LOG_LEVEL || '').toUpperCase(),
    ENABLED: process.env.LOG_ENABLED === 'true' ? true : process.env.LOG_ENABLED === 'false' ? false : undefined,
    TO_CONSOLE: process.env.LOG_TO_CONSOLE === 'true',
    TO_FILE: process.env.LOG_TO_FILE === 'true',
  },

  // Debug Configuration
  DEBUG: {
    ENABLED: process.env.DEBUG_ENABLED === 'true' ? true : process.env.DEBUG_ENABLED === 'false' ? false : undefined,
    SECRET_KEY: process.env.DEBUG_SECRET_KEY || '',
  },

  // SQL Printing Configuration
  SQL_PRINT: {
    ENABLED: process.env.SQL_PRINT_ENABLED === 'true',
  },

  // Database Configuration
  DATABASE: {
    HOST: process.env.MYSQL_HOST || 'localhost',
    USER: process.env.MYSQL_USER || 'root',
    DATABASE: process.env.MYSQL_DATABASE || '',
    PASSWORD: process.env.MYSQL_PASSWORD || '',
  },

  // JWT Configuration
  JWT: {
    SECRET_KEY: process.env.JWT_SECRET_KEY || 'your-secret-key',
  },

  // Mail Configuration
  MAIL: {
    HOST: process.env.SENDERHOSTNAME || 'smtp.gmail.com',
    PORT: parseInt(process.env.SENDERPORT) || 587,
    SECURE: process.env.SENDERSECURE === 'true',
    AUTH: {
      USER: process.env.SENDEREMAIL || '',
      PASS: process.env.SENDEREMAILPWD || '',
    },
  },

  // Third-party Services
  GUPSHUP: {
    USER_ID: process.env.GUPSHUP_USER_ID || '',
    PASSWORD: process.env.GUPSHUP_PASSWORD || '',
  },

  // MSG91 Configuration
  MSG91: {
    API_URL: process.env.MSG91_API_URL,
    AUTH_KEY: process.env.MSG91_AUTH_KEY,
    SENDER_ID: process.env.MSG91_SENDER_ID || 'TFWLLP',
    OTP_TEMPLATE_ID: process.env.MSG91_OTP_TEMPLATE_ID || '',
    DEFAULT_TEMPLATE_ID: process.env.MSG91_AUTH_KEY,
  },

  // Redis Configuration
  REDIS: {
    HOST: process.env.REDIS_HOST || '127.0.0.1',
    PORT: process.env.REDIS_PORT || 6379,
    USERNAME: process.env.REDIS_USERNAME || 'default',
    PASSWORD: process.env.REDIS_PASSWORD || undefined,
  },

  // AWS S3 Bucket Configuration
  S3_CONFIG: {
    ACCESS_KEY_ID: process.env.S3_ACCESS_KEY,
    SECRET_ACCESS_KEY: process.env.S3_SECRET_KEY,
    BUCKET: process.env.S3_BUCKET_NAME,
    REGION: process.env.S3_REGION || 'ap-south-1',
  },

  // Digital Ocean Spaces Configuration
  DO_CONFIG: {
    ACCESS_KEY_ID: process.env.DO_ACCESS_KEY,
    SECRET_ACCESS_KEY: process.env.DO_SECRET_KEY,
    ENDPOINT: process.env.DO_ENDPOINT || 'blr1.cdn.digitaloceanspaces.com',
    BUCKET: process.env.DO_BUCKET_NAME,
    REGION: process.env.DO_REGION || 'ap-south-1',
  },

  // API URLs
  URLS: {
    BASE_URL: process.env.BASE_URL || 'http://localhost:3000',
    PORTAL_BASE_URL: process.env.PORTAL_BASE_URL || 'http://localhost:5147',
  },

  // User Context (Runtime variables)
  USER_CONTEXT: {
    USER_ID: process.env.USER_ID || null,
    USER_IP: process.env.USER_IP || null,
  },
};

module.exports = ENV;
