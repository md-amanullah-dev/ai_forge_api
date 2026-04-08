const fs = require('node:fs').promises;
const path = require('node:path');

const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const AdmZip = require('adm-zip');
const multer = require('multer');

const constants = require('@/config/constants');

const { slugify } = require('@/helpers/general.helper');

const { logger } = require('@/logger');

class UploadMiddleware {
  constructor(globalConfig = {}) {
    // Merge global config with defaults
    this.config = { ...constants.DEFAULT_SETTINGS, ...globalConfig };
    this.tempFiles = []; // Track uploaded files for cleanup
    this.sseClients = new Map(); // Store SSE connections by uploadId
  }

  // Normalize path based on configuration
  _normalizePath(filePath, config = {}) {
    const normalize = config.normalizePath !== false; // Default to true

    if (normalize) {
      // Replace backslashes with forward slashes for consistency
      return filePath.replace(/\\/g, '/');
    }

    return filePath;
  }

  // Extract URI relative to basePath (uploads directory)
  _getRelativeUri(filePath, config = {}) {
    // Get relative path from basePath
    let relativePath = path.relative(config.basePath, filePath);

    // Normalize the path separators
    relativePath = this._normalizePath(relativePath, config);
    // relativePath = this.config.normalizePath ? 'uploads/' + relativePath : 'uploads\\' + relativePath;

    return relativePath;
  }

  // SSE: Register a new client connection
  registerSSEClient(uploadId, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });

    this.sseClients.set(uploadId, res);

    // Send initial connection confirmation
    this._sendSSEEvent(uploadId, {
      status: 'connected',
      progress: 0,
      message: 'Connection established',
    });

    // Handle client disconnect
    res.on('close', () => {
      this.sseClients.delete(uploadId);
    });
  }

  // SSE: Send event to specific client
  _sendSSEEvent(uploadId, data) {
    const client = this.sseClients.get(uploadId);
    if (client) {
      client.write(`data: ${JSON.stringify(data)}\n\n`);
    }
  }

  // SSE: Update upload progress
  _updateProgress(uploadId, status, progress, message) {
    // Ensure progress stays within 0-100 bounds
    const boundedProgress = Math.min(Math.max(progress, 0), 100);

    // Round to nearest whole number to avoid decimal values
    const roundedProgress = Math.round(boundedProgress);

    this._sendSSEEvent(uploadId, {
      status,
      progress: roundedProgress,
      message,
      timestamp: new Date().toISOString(),
    });
  }

  // SSE: Complete upload and close connection
  _completeUpload(uploadId, success, data = {}) {
    this._sendSSEEvent(uploadId, {
      status: success ? 'completed' : 'failed',
      progress: success ? 100 : 0,
      ...data,
    });

    // Close connection after a short delay
    setTimeout(() => {
      const client = this.sseClients.get(uploadId);
      if (client) {
        client.end();
        this.sseClients.delete(uploadId);
      }
    }, 500);
  }

  // Get file category based on MIME type
  _getFileCategory(mimetype) {
    for (const [category, mimeTypes] of Object.entries(constants.ALLOWED_MIME_TYPES)) {
      if (mimeTypes.includes(mimetype)) {
        return category;
      }
    }
    return null;
  }

  // Format date folder based on configured format
  _formatDateFolder(format) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    switch (format) {
      case constants.DATE_FORMATS.SLASH:
        return `${year}/${month}/${day}`;
      case constants.DATE_FORMATS.UNDERSCORE:
        return `${year}_${month}_${day}`;
      case constants.DATE_FORMATS.REVERSE_UNDERSCORE:
        return `${day}_${month}_${year}`;
      case constants.DATE_FORMATS.REVERSE_DASH:
        return `${day}-${month}-${year}`;
      default:
        return `${year}/${month}/${day}`;
    }
  }

  // Slugify filename with options
  _slugifyFilename(filename, routeConfig = {}) {
    const config = { ...this.config, ...routeConfig };

    // Extract file extension and basename
    const ext = path.extname(filename);
    const basename = path.basename(filename, ext);

    // Slugify options
    const slugifyOptions = {
      remove: config.slugRemove || /[*+~.,()'"!:@]/g,
      lower: config.slugLowercase !== false,
      locale: config.slugLocale || 'en',
      trim: config.slugTrim !== false,
    };

    // Slugify the basename
    const slugifiedBasename = slugify(basename, slugifyOptions);

    // Return slugified filename with extension
    return `${slugifiedBasename}${ext}`;
  }

  // Build complete file path with all options
  _buildFilePath(category, filename, routeConfig = {}) {
    const config = { ...this.config, ...routeConfig };
    let filePath = config.basePath;

    // Add category folder
    filePath = path.join(filePath, category);

    // Add date folder if enabled
    if (config.includeDateFolder) {
      const dateFolder = this._formatDateFolder(config.dateFormat);
      filePath = path.join(filePath, dateFolder);
    }

    // Add custom subfolder if provided
    if (config.customPath) {
      filePath = path.join(filePath, config.customPath);
    }

    // Slugify the filename
    let finalFilename = this._slugifyFilename(filename, routeConfig);

    // Add timestamp if enabled
    if (config.appendTimestamp) {
      const timestamp = Date.now();
      const ext = path.extname(finalFilename);
      const basename = path.basename(finalFilename, ext);
      finalFilename = `${timestamp}_${basename}${ext}`;
    }

    const fullPath = path.join(filePath, finalFilename);

    // Normalize path based on configuration
    return this._normalizePath(fullPath, config);
  }

  // Create directory recursively
  async _ensureDir(dirPath) {
    try {
      // Use the original path for actual filesystem operations
      await fs.mkdir(dirPath, { recursive: true });
    } catch (err) {
      throw new Error(`Failed to create directory: ${err.message}`);
    }
  }

  // Configure multer storage
  _getMulterStorage(routeConfig = {}) {
    return multer.diskStorage({
      destination: async (req, file, cb) => {
        try {
          const category = this._getFileCategory(file.mimetype);
          if (!category) {
            return cb(new Error(`File type not allowed: ${file.mimetype}`));
          }

          const filePath = this._buildFilePath(category, file.originalname, routeConfig);
          // Use original path for filesystem operations
          const dir = path.dirname(filePath);
          await this._ensureDir(dir);

          cb(null, dir);
        } catch (err) {
          cb(err);
        }
      },
      filename: (req, file, cb) => {
        const config = { ...this.config, ...routeConfig };
        let filename = this._slugifyFilename(file.originalname, routeConfig);

        if (config.appendTimestamp) {
          const timestamp = Date.now();
          const ext = path.extname(filename);
          const basename = path.basename(filename, ext);
          filename = `${timestamp}_${basename}${ext}`;
        }

        cb(null, filename);
      },
    });
  }

  // File filter for validation
  _fileFilter(req, file, cb) {
    try {
      const category = this._getFileCategory(file.mimetype);

      if (!category) {
        // Create a custom error that will be caught by multer
        const error = new Error(`File type not allowed: ${file.mimetype}`);
        error.code = 'LIMIT_FILE_TYPE';
        return cb(error, false);
      }

      cb(null, true);
    } catch (err) {
      // Catch any unexpected errors to prevent crashes
      const error = new Error(`File validation error: ${err.message}`);
      error.code = 'VALIDATION_ERROR';
      cb(error, false);
    }
  }

  // Upload to AWS S3 with progress tracking
  async _uploadToS3(filePath, key, uploadId, fileIndex, totalFiles, progressStart, progressRange, mimetype) {
    const s3Client = new S3Client({
      region: constants.S3_CONFIG.REGION,
      credentials: {
        accessKeyId: constants.S3_CONFIG.ACCESS_KEY_ID,
        secretAccessKey: constants.S3_CONFIG.SECRET_ACCESS_KEY,
      },
    });

    const fileContent = await fs.readFile(filePath);

    const command = new PutObjectCommand({
      Bucket: constants.S3_CONFIG.BUCKET,
      Key: key,
      Body: fileContent,
      ACL: 'public-read',
      ContentType: mimetype || 'application/octet-stream',
    });

    await s3Client.send(command);

    // Only update progress when file is COMPLETED
    if (uploadId) {
      const currentProgress = progressStart + ((fileIndex + 1) / totalFiles) * progressRange;
      this._updateProgress(uploadId, 'processing', currentProgress, `Uploaded file ${fileIndex + 1}/${totalFiles} to S3 Bucket`);
    }

    return `https://${constants.S3_CONFIG.BUCKET}.s3.${constants.S3_CONFIG.REGION}.amazonaws.com/${key}`;
  }

  // Upload to Digital Ocean Spaces with progress tracking
  async _uploadToDigitalOcean(filePath, key, uploadId, fileIndex, totalFiles, progressStart, progressRange, mimetype) {
    const s3Client = new S3Client({
      region: constants.DO_CONFIG.REGION,
      endpoint: constants.DO_CONFIG.ENDPOINT,
      credentials: {
        accessKeyId: constants.DO_CONFIG.ACCESS_KEY_ID,
        secretAccessKey: constants.DO_CONFIG.SECRET_ACCESS_KEY,
      },
    });

    const fileContent = await fs.readFile(filePath);

    const command = new PutObjectCommand({
      Bucket: constants.DO_CONFIG.BUCKET,
      Key: key,
      Body: fileContent,
      ACL: 'public-read',
      ContentType: mimetype || 'application/octet-stream',
    });

    await s3Client.send(command);

    // Only update progress when file is COMPLETED
    if (uploadId) {
      const currentProgress = progressStart + ((fileIndex + 1) / totalFiles) * progressRange;
      this._updateProgress(uploadId, 'processing', currentProgress, `Uploaded file ${fileIndex + 1}/${totalFiles} to Digital Ocean`);
    }

    return `https://${constants.DO_CONFIG.bucket}.${constants.DO_CONFIG.region}.digitaloceanspaces.com/${key}`;
  }

  // Extract and process ZIP files recursively with progress tracking
  async _handleZipExtraction(zipPath, routeConfig, uploadId, progressStart, progressRange) {
    if (uploadId) {
      this._updateProgress(uploadId, 'extracting', progressStart, 'Starting ZIP extraction...');
    }

    const zip = new AdmZip(zipPath);
    const zipEntries = zip.getEntries();
    const extractedFiles = [];
    const totalEntries = zipEntries.filter((e) => !e.isDirectory).length;
    let processedEntries = 0;

    for (const entry of zipEntries) {
      if (entry.isDirectory) continue;

      // Extract to temp location
      const tempPath = path.join(path.dirname(zipPath), entry.entryName);
      await this._ensureDir(path.dirname(tempPath));
      zip.extractEntryTo(entry, path.dirname(tempPath), false, true);

      processedEntries++;
      if (uploadId) {
        const progress = progressStart + (processedEntries / totalEntries) * progressRange;
        this._updateProgress(uploadId, 'extracting', progress, `Extracting files: ${processedEntries}/${totalEntries}`);
      }

      // Determine file type and process
      const ext = path.extname(entry.name).toLowerCase();
      let mimetype = 'application/octet-stream';

      // Map extension to mimetype
      if (['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext)) {
        mimetype = `image/${ext.slice(1)}`;
      } else if (['.mp4', '.webm', '.avi'].includes(ext)) {
        mimetype = `video/${ext.slice(1)}`;
      } else if (['.xlsx', '.xls', '.pdf', '.doc', '.docx'].includes(ext)) {
        mimetype = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      }

      const category = this._getFileCategory(mimetype);
      if (category) {
        const slugifiedName = this._slugifyFilename(entry.name, routeConfig);
        const newPath = this._buildFilePath(category, slugifiedName, routeConfig);
        await this._ensureDir(path.dirname(newPath));
        await fs.rename(tempPath, newPath);

        // Normalize paths for response
        const normalizedPath = this._normalizePath(newPath, routeConfig);
        const normalizedOriginalPath = this._normalizePath(entry.entryName, routeConfig);
        const normalizedOriginalDir = this._normalizePath(path.dirname(entry.entryName), routeConfig);
        const uri = this._getRelativeUri(newPath, routeConfig);

        // Store original path information for ZIP files with mimetype
        extractedFiles.push({
          path: normalizedPath,
          category,
          originalname: entry.name,
          slugifiedName: slugifiedName,
          originalPath: normalizedOriginalPath,
          originalDir: normalizedOriginalDir,
          uri: uri,
          mimetype: mimetype,
          fileExtension: ext, // Add mimetype for extracted files
        });
      }
    }

    if (uploadId) {
      this._updateProgress(uploadId, 'extracting', progressStart + progressRange, 'ZIP extraction completed');
    }

    return extractedFiles;
  }

  // Process uploaded files to cloud storage with progress tracking
  async _processCloudUpload(files, routeConfig, uploadId, progressStart, progressRange) {
    const config = { ...this.config, ...routeConfig };
    const processedFiles = [];
    const totalFiles = files.length;

    // Send initial message
    if (uploadId && totalFiles > 0) {
      this._updateProgress(uploadId, 'processing', progressStart, `Starting upload of ${totalFiles} files to ${config.provider}...`);
    }

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const mimetype = file.mimetype;
      let url = file.path;

      if (config.provider === constants.STORAGE_PROVIDERS.S3) {
        const key = this._normalizePath(path.relative(config.basePath, file.path), { normalizePath: true });
        url = await this._uploadToS3(file.path, key, uploadId, i, totalFiles, progressStart, progressRange, mimetype);
      } else if (config.provider === constants.STORAGE_PROVIDERS.DIGITAL_OCEAN) {
        const key = this._normalizePath(path.relative(config.basePath, file.path), { normalizePath: true });
        url = await this._uploadToDigitalOcean(file.path, key, uploadId, i, totalFiles, progressStart, progressRange, mimetype);
      } else {
        // For local storage
        if (uploadId) {
          const progress = progressStart + ((i + 1) / totalFiles) * progressRange;
          this._updateProgress(uploadId, 'processing', progress, `Processed file ${i + 1}/${totalFiles}`);
        }
      }

      // Normalize paths for response
      const normalizedPath = this._normalizePath(file.path, config);
      const normalizedUrl = this._normalizePath(url, config);
      const uri = this._getRelativeUri(file.path, config);

      // Build consistent file info for all files
      const fileInfo = {
        path: normalizedPath,
        category: file.category || this._getFileCategory(mimetype),
        originalname: file.originalname,
        slugifiedName: file.slugifiedName || this._slugifyFilename(file.originalname, routeConfig),
        mimetype: mimetype,
        fileExtension: path.extname(file.originalname).toLowerCase(),
        url: normalizedUrl,
        uri: uri,
        provider: config.provider,
      };

      // Add original path information for ALL files to maintain consistency
      const relativePath = path.relative(config.basePath, file.path);
      fileInfo.originalPath = file.originalPath || this._normalizePath(relativePath, config);
      fileInfo.originalDir = file.originalDir || this._normalizePath(path.dirname(fileInfo.originalPath), config);

      processedFiles.push(fileInfo);
      this.tempFiles.push(file.path);
    }

    return processedFiles;
  }

  // Clean up local files after cloud upload
  async _cleanup() {
    for (const filePath of this.tempFiles) {
      try {
        await fs.unlink(filePath);
        // Remove empty parent directories recursively
        await this._removeEmptyDirs(path.dirname(filePath));
      } catch (err) {
        logger.error(`Cleanup failed for ${filePath}:`, { msg: err.message });
      }
    }
    this.tempFiles = [];
  }

  // Remove empty directories recursively
  async _removeEmptyDirs(dir) {
    try {
      const files = await fs.readdir(dir);
      if (files.length === 0) {
        await fs.rmdir(dir);
        // Check parent directory
        const parent = path.dirname(dir);
        if (parent !== this.config.basePath && parent !== process.cwd()) {
          await this._removeEmptyDirs(parent);
        }
      }
    } catch (err) {
      // Directory not empty or doesn't exist, ignore
    }
  }

  // Error handler for multer errors
  _handleMulterError(err, res) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: 'File size exceeds the maximum allowed limit.',
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.message === 'Unexpected field') {
      return res.status(400).json({
        success: false,
        error: 'Only one file is allowed for this field. Please send a single file.',
      });
    }
    if (err.code === 'LIMIT_FILE_TYPE') {
      return res.status(400).json({
        success: false,
        error: err.message,
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        error: `Too many files. Maximum ${this.config.maxFiles} files allowed.`,
      });
    }
    if ((err.message && err.message.includes('File type not allowed')) || err.message.includes('Unsupported file type')) {
      return res.status(400).json({
        success: false,
        error: err.message,
      });
    }

    logger.error('Upload middleware error:', err);
    return res.status(500).json({
      success: false,
      error: 'File upload failed due to an internal server error.',
    });
  }

  // Main upload handler - single file with SSE support
  single(fieldName, routeConfig = {}) {
    const config = { ...this.config, ...routeConfig };
    const storage = this._getMulterStorage(config);
    const upload = multer({
      storage,
      fileFilter: this._fileFilter.bind(this),
      limits: { fileSize: Math.max(...Object.values(constants.MAX_FILE_SIZE)) },
    }).single(fieldName);

    return async (req, res, next) => {
      const uploadId = req.headers['x-upload-id'];

      if (uploadId) {
        this._updateProgress(uploadId, 'uploading', 0, 'Starting file upload...');
      }

      upload(req, res, async (err) => {
        // Handle multer errors gracefully
        if (err) {
          if (uploadId) {
            this._completeUpload(uploadId, false, { error: err.message });
          }
          return this._handleMulterError(err, res);
        }

        if (!req.file) {
          return next();
        }

        try {
          if (uploadId) {
            this._updateProgress(uploadId, 'uploading', 10, 'File received, processing...');
          }

          const category = this._getFileCategory(req.file.mimetype);

          // Handle ZIP extraction
          if (category === 'zip') {
            const extracted = await this._handleZipExtraction(req.file.path, config, uploadId, 10, 20);
            req.file.extractedFiles = await this._processCloudUpload(extracted, config, uploadId, 30, 50);
            this.tempFiles.push(req.file.path);

            // For ZIP files, set the main file info to be consistent
            req.file = {
              path: this._normalizePath(req.file.path, config),
              category: 'zip',
              originalname: req.file.originalname,
              slugifiedName: this._slugifyFilename(req.file.originalname, routeConfig),
              originalPath: this._normalizePath(path.relative(config.basePath, req.file.path), config),
              originalDir: this._normalizePath(path.dirname(path.relative(config.basePath, req.file.path)), config),
              uri: this._getRelativeUri(req.file.path, config),
              mimetype: req.file.mimetype,
              fileExtension: path.extname(req.file.originalname).toLowerCase(),
              url: this._normalizePath(req.file.path, config),
              provider: config.provider,
              extractedFiles: req.file.extractedFiles,
            };
          } else {
            // Regular file - process through cloud upload for consistency
            const processedFiles = await this._processCloudUpload([req.file], config, uploadId, 10, 70);
            req.file = processedFiles[0];
          }

          if (uploadId) {
            this._updateProgress(uploadId, 'finalizing', 90, 'Finalizing upload...');
          }

          // Cleanup if uploaded to cloud
          if (config.provider !== constants.STORAGE_PROVIDERS.LOCAL) {
            await this._cleanup();
          }

          if (uploadId) {
            this._updateProgress(uploadId, 'finalizing', 100, 'Upload completed successfully');
            this._completeUpload(uploadId, true, { message: 'Upload completed' });
          }

          next();
        } catch (err) {
          logger.error('File processing error:', err);
          if (uploadId) {
            this._completeUpload(uploadId, false, { error: 'File processing failed' });
          }
          res.status(500).json({
            success: false,
            error: 'File processing failed.',
          });
        }
      });
    };
  }

  // Main upload handler - multiple files with SSE support
  multiple(fieldName, maxCount = 5, routeConfig = {}) {
    const config = { ...this.config, ...routeConfig, maxFiles: maxCount || config.maxFiles };
    const storage = this._getMulterStorage(config);
    const upload = multer({
      storage,
      fileFilter: this._fileFilter.bind(this),
      limits: {
        fileSize: Math.max(...Object.values(constants.MAX_FILE_SIZE)),
        files: config.maxFiles,
      },
    }).array(fieldName, config.maxFiles);

    return async (req, res, next) => {
      const uploadId = req.headers['x-upload-id'];

      if (uploadId) {
        this._updateProgress(uploadId, 'uploading', 0, 'Starting multiple file upload...');
      }

      upload(req, res, async (err) => {
        // Handle multer errors gracefully
        if (err) {
          if (uploadId) {
            this._completeUpload(uploadId, false, { error: err.message });
          }
          return this._handleMulterError(err, res);
        }

        if (!req.files || req.files.length === 0) {
          return next();
        }

        try {
          if (uploadId) {
            this._updateProgress(uploadId, 'uploading', 10, `Processing ${req.files.length} files...`);
          }

          const allFiles = [];

          for (const file of req.files) {
            const category = this._getFileCategory(file.mimetype);

            // Handle ZIP extraction
            if (category === 'zip') {
              // ZIP extraction: 10% to 30% of progress
              const extracted = await this._handleZipExtraction(file.path, config, uploadId, 10, 20);
              allFiles.push(...extracted);
              this.tempFiles.push(file.path);
            } else {
              allFiles.push(file);
            }
          }

          // Process all files to cloud storage: 30% to 80% of progress
          req.files = await this._processCloudUpload(allFiles, config, uploadId, 30, 50);

          if (uploadId) {
            this._updateProgress(uploadId, 'finalizing', 90, 'Finalizing upload...');
          }

          // Cleanup if uploaded to cloud
          if (config.provider !== constants.STORAGE_PROVIDERS.LOCAL) {
            await this._cleanup();
          }

          if (uploadId) {
            this._updateProgress(uploadId, 'finalizing', 100, 'All files uploaded successfully');
            this._completeUpload(uploadId, true, { message: 'Upload completed' });
          }

          next();
        } catch (err) {
          logger.error('File processing error:', err);
          if (uploadId) {
            this._completeUpload(uploadId, false, { error: 'File processing failed' });
          }
          res.status(500).json({
            success: false,
            error: 'File processing failed.',
          });
        }
      });
    };
  }
}

module.exports = UploadMiddleware;
