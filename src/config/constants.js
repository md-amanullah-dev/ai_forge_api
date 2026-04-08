const path = require('node:path');

const ENV = require('@/config/env');

const { ValidSource, FileUploadType } = require('@/types');

module.exports = {
  apiVersions: ['v1'],
  validSource: [ValidSource.ANDROID, ValidSource.IOS, ValidSource.WEB],
  saltRounds: 10,
  systemUserSlug: 'user',
  APP_NAME: 'TaskFlow',
  MAX_REQUESTS_PER_MINUTE: 100,
  // File upload configuration
  // Storage providers
  STORAGE_PROVIDERS: {
    LOCAL: 'local',
    S3: 's3',
    DIGITAL_OCEAN: 'digital_ocean',
  },

  // File type categories
  FILE_TYPES: {
    IMAGE: 'images',
    VIDEO: 'videos',
    DOCUMENT: 'documents',
    ZIP: 'zip',
  },

  // Date folder formats
  DATE_FORMATS: {
    SLASH: 'YYYY/MM/DD', // 2025/10/29
    UNDERSCORE: 'YYYY_MM_DD', // 2025_10_29
    REVERSE_UNDERSCORE: 'DD_MM_YYYY', // 29_10_2025
    REVERSE_DASH: 'DD-MM-YYYY', // 29-10-2025
  },

  // Allowed MIME types by category
  ALLOWED_MIME_TYPES: {
    images: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
    videos: ['video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo', 'video/webm'],
    documents: [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    zip: ['application/zip', 'application/x-zip-compressed', 'application/x-rar-compressed', 'application/x-7z-compressed'],
  },

  // Max file sizes (in bytes)
  MAX_FILE_SIZE: {
    images: 5 * 1024 * 1024, // 5MB
    videos: 100 * 1024 * 1024, // 100MB
    documents: 10 * 1024 * 1024, // 10MB
    zip: 1024 * 1024 * 1024, // 1 GB
  },

  // Default upload settings
  DEFAULT_SETTINGS: {
    provider: 'local',
    basePath: path.join(process.cwd(), 'uploads'),
    dateFormat: 'YYYY/MM/DD',
    includeDateFolder: true,
    appendTimestamp: true,
    normalizePath: true,
    maxFiles: 10,
  },

  // AWS S3 Configuration
  S3_CONFIG: {
    ...ENV.S3_CONFIG,
  },

  // Digital Ocean Spaces Configuration
  DO_CONFIG: {
    ...ENV.DO_CONFIG,
  },

  // Cache Configuration
  CACHE: {
    DEFAULT_EXPIRY: 3600, // 1 hour in seconds
  },
};
