# Flexible Upload Middleware for Node.js

A powerful, flexible, and configurable media upload middleware built with Multer, supporting local storage, AWS S3, and Digital Ocean Spaces.

## Features

- ✅ Single and multiple file uploads
- ✅ Support for images, videos, documents (Excel, PDF, Word), and ZIP files
- ✅ Automatic file organization by type (images/, videos/, documents/)
- ✅ Configurable date folder structures
- ✅ Timestamp appending to filenames
- ✅ Upload to local storage, AWS S3, or Digital Ocean Spaces
- ✅ Automatic ZIP extraction with recursive file handling
- ✅ Automatic cleanup after cloud upload
- ✅ Global and route-level configuration
- ✅ MIME type validation and file size limits

## Installation

```bash
npm install
```

Copy `.env.example` to `.env` and configure your credentials:

```bash
cp .env.example .env
```

## File Structure

```
project/
├── config/
│   └── constants.js          # Configuration constants
├── middleware/
│   └── uploadMiddleware.js   # Main middleware class
├── uploads/                   # Local storage (auto-created)
│   ├── images/
│   │   └── 2025/10/29/
│   ├── videos/
│   │   └── 2025/10/29/
│   └── documents/
│       └── 2025/10/29/
├── server.js                  # Usage examples
├── package.json
└── .env
```

## Configuration Options

### Global Configuration (constants.js)

All configurations can be modified in `config/constants.js`:

- **Storage providers**: `local`, `s3`, `digital_ocean`
- **Date formats**: `YYYY/MM/DD`, `YYYY_MM_DD`, `DD_MM_YYYY`, `DD-MM-YYYY`
- **File size limits**: Configure per file type
- **Allowed MIME types**: Configure per category
- **Default settings**: Base path, date format, timestamp behavior

### Route-Level Configuration

Override any global setting at the route level:

```javascript
uploader.single('file', {
  provider: 's3', // local, s3, digital_ocean
  customPath: 'products/rings', // Custom subfolder
  includeDateFolder: false, // Include date folder
  appendTimestamp: true, // Add timestamp to filename
  dateFormat: 'YYYY/MM/DD', // Date folder format
});
```

## Usage Examples

### Basic Single File Upload

```javascript
const UploadMiddleware = require('./middleware/uploadMiddleware');
const uploader = new UploadMiddleware();

router.post('/upload', uploader.single('file'), (req, res) => {
  res.json({ file: req.file });
});
```

### Multiple Files Upload

```javascript
router.post(
  '/upload/multiple',
  uploader.multiple('files', 5), // Field name and max count
  (req, res) => {
    res.json({ files: req.files });
  }
);
```

### Upload to Custom Folder

```javascript
router.post(
  '/upload/products',
  uploader.single('image', {
    customPath: 'products/rings',
    includeDateFolder: false,
  }),
  (req, res) => {
    res.json({ file: req.file });
  }
);
```

### Upload to AWS S3

```javascript
router.post(
  '/upload/s3',
  uploader.multiple('files', 10, {
    provider: 's3',
    dateFormat: 'YYYY_MM_DD',
    customPath: 'products/earrings',
  }),
  (req, res) => {
    res.json({ files: req.files });
  }
);
```

### Upload to Digital Ocean Spaces

```javascript
router.post(
  '/upload/do',
  uploader.single('video', {
    provider: 'digital_ocean',
    dateFormat: 'DD-MM-YYYY',
  }),
  (req, res) => {
    res.json({ file: req.file });
  }
);
```

### ZIP File Auto-Extraction

```javascript
router.post('/upload/zip', uploader.single('zipfile'), (req, res) => {
  // ZIP is automatically extracted
  // Files are organized by type
  res.json({
    extractedFiles: req.file.extractedFiles,
  });
});
```

## File Path Examples

Based on your configuration, files will be organized as follows:

**Default (with date folder and timestamp):**

```
/uploads/images/2025/10/29/1730217600000_photo.png
/uploads/videos/2025/10/29/1730217600000_video.mp4
```

**Custom path without date:**

```
/uploads/images/products/rings/1730217600000_ring.jpg
```

**Different date format:**

```
/uploads/images/2025_10_29/photo.png
/uploads/images/29-10-2025/photo.png
```

**Without timestamp:**

```
/uploads/images/2025/10/29/photo.png
```

## Supported File Types

### Images

- JPEG, JPG, PNG, GIF, WebP, SVG
- Max size: 5MB (configurable)

### Videos

- MP4, MPEG, QuickTime, AVI, WebM
- Max size: 100MB (configurable)
- No thumbnail generation

### Documents

- Excel (.xls, .xlsx)
- PDF
- Word (.doc, .docx)
- Max size: 10MB (configurable)

### Archives

- ZIP, RAR, 7Z
- Max size: 50MB (configurable)
- Auto-extraction enabled

## Cleanup Behavior

When uploading to cloud storage (S3 or Digital Ocean):

- Files are first saved locally
- Then uploaded to the cloud
- Local files are automatically deleted
- Empty folders are recursively removed
- Only uploaded files are cleaned (safe operation)

## Multiple Instances

Create separate middleware instances with different configurations:

```javascript
const localUploader = new UploadMiddleware({
  provider: 'local',
});

const s3Uploader = new UploadMiddleware({
  provider: 's3',
  dateFormat: 'YYYY_MM_DD',
});

// Use different uploaders for different routes
router.post('/local', localUploader.single('file'), handler);
router.post('/cloud', s3Uploader.single('file'), handler);
```

## Error Handling

```javascript
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      error: err.message,
    });
  }

  res.status(500).json({
    success: false,
    error: err.message,
  });
});
```

## Environment Variables

Required for AWS S3:

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `AWS_BUCKET_NAME`

Required for Digital Ocean:

- `DO_ACCESS_KEY_ID`
- `DO_SECRET_ACCESS_KEY`
- `DO_ENDPOINT`
- `DO_BUCKET_NAME`
- `DO_REGION`

## License

MIT
