# Helpers Directory

This directory contains helper functions that provide reusable utility functionality across the application.

## Files

### `general.helper.js`

Contains comprehensive general-purpose helper functions organized into functional categories:

#### String Manipulation

- `generateRandomString(length, charset)` - Generate random string with custom charset
- `generateUUID()` - Generate UUID v4
- `generateSecureToken(length)` - Generate secure random token
- `hashString(input)` - SHA-256 hash
- `cleanString(str)` - Remove HTML tags and special characters
- `slugify(str)` - Convert string to URL-friendly slug
- `capitalizeWords(str)` - Capitalize first letter of each word
- `toCamelCase(str)` - Convert to camelCase
- `toKebabCase(str)` - Convert to kebab-case
- `toSnakeCase(str)` - Convert to snake_case

#### Validation Functions

- `isValidEmail(email)` - Email format validation
- `isValidPhone(phone)` - Phone number validation
- `isValidURL(url)` - URL validation
- `formatPhone(phone, format)` - Format phone numbers
- `normalizePhoneNumber(phone, countryCode)` - Validate and normalize phone numbers

#### Date & Time Utilities

- `formatCurrency(amount, currency, locale)` - Format currency values
- `formatNumber(num, locale)` - Format numbers with localization
- `formatDate(date, format)` - Format date with moment.js
- `getTimeAgo(date)` - Get relative time string
- `isToday(date)` - Check if date is today
- `isYesterday(date)` - Check if date is yesterday
- `isTomorrow(date)` - Check if date is tomorrow
- `getStartOfDay(date)` - Get start of day
- `getEndOfDay(date)` - Get end of day
- `addDays(date, days)` - Add days to date
- `subtractDays(date, days)` - Subtract days from date
- `getDaysDifference(date1, date2)` - Get difference in days
- `getCurrentTimestamp()` - MySQL compatible timestamp

#### JWT & Token Management

- `generateJWT(payload, options)` - Generate JWT tokens (uses internal secret)
- `verifyJWT(token)` - Verify JWT tokens (uses internal secret)
- `decodeJWT(token)` - Decode JWT without verification
- `extractTokenFromHeader(authHeader, scheme)` - Extract Bearer tokens
- `generateRefreshToken(length)` - Generate secure refresh tokens
- `isTokenExpired(token)` - Check token expiration
- `getTokenExpiration(token)` - Get token expiration date
- `generateApiKey(prefix, length)` - Generate API keys

#### Authentication & Security

- `hashPassword(password, saltRounds)` - Secure password hashing with PBKDF2
- `verifyPassword(password, hashedPassword)` - Verify passwords
- `generateCSRFToken(sessionId, secret)` - Generate CSRF tokens
- `verifyCSRFToken(token, sessionId, secret, maxAge)` - Verify CSRF tokens
- `generateRateLimitKey(identifier, action, window)` - Rate limiting keys
- `generateSessionId(length)` - Generate secure session IDs

#### Request & Response Helpers

- `getClientIp(req)` - Extract real client IP (handles proxies/CDN)
- `parseUserAgent(userAgent)` - Parse browser, OS, device info
- `sanitizeRequestBody(body, allowedFields)` - Whitelist request fields
- `generateRequestId(prefix)` - Generate unique request IDs
- `isValidSource(source, validSources)` - Validate request sources
- `extractPaginationParams(query, defaultLimit, maxLimit)` - Parse pagination

#### Data Validation & Transformation

- `validateRequiredFields(obj, requiredFields)` - Validate required fields
- `transformDbRow(row, excludeFields)` - Transform DB rows for API
- `camelToSnakeCase(obj)` - Convert for database operations
- `snakeToCamelCase(obj)` - Convert for API responses

#### Object & Array Utilities

- `deepClone(obj)` - Deep clone objects
- `deepMerge(target, ...sources)` - Merge objects deeply
- `isObject(item)` - Check if value is object
- `getNestedProperty(obj, path, defaultValue)` - Safe nested property access
- `setNestedProperty(obj, path, value)` - Set nested properties
- `removeEmptyValues(obj)` - Remove null/undefined values
- `pick(obj, keys)` - Pick specific properties
- `omit(obj, keys)` - Omit specific properties

#### Utility Functions

- `debounce(func, wait, immediate)` - Debounce function calls
- `throttle(func, limit)` - Throttle function calls
- `sleep(ms)` - Async sleep utility
- `retry(fn, retries, delay)` - Retry with exponential backoff
- `isEmpty(value)` - Check if value is empty
- `isNotEmpty(value)` - Check if value is not empty

#### Random & Math Utilities

- `randomInt(min, max)` - Generate random integers
- `randomFloat(min, max)` - Generate random floats
- `shuffleArray(array)` - Shuffle array elements
- `getRandomItem(array)` - Get random array item
- `removeDuplicates(array)` - Remove duplicate values
- `groupBy(array, key)` - Group array by key
- `sortBy(array, key, order)` - Sort array by key
- `chunk(array, size)` - Split array into chunks
- `flatten(array, depth)` - Flatten nested arrays
- `unique(array)` - Get unique values
- `intersection(array1, array2)` - Array intersection
- `difference(array1, array2)` - Array difference
- `union(array1, array2)` - Array union

#### File & Media Helpers

- `generateUniqueFilename(originalName, prefix)` - Generate unique filenames
- `isValidFileType(filename, allowedTypes)` - Validate file extensions
- `formatFileSize(bytes)` - Human-readable file sizes

#### Advanced Utilities

- `generateOTP(length, alphanumeric)` - Generate OTPs
- `maskSensitiveData(data, visibleStart, visibleEnd, maskChar)` - Mask sensitive data
- `generateCorrelationId()` - Generate correlation IDs for tracing
- `isProduction(env)` - Check production environment
- `isDevelopment(env)` - Check development environment
- `safeJsonParse(jsonString, fallback)` - Safe JSON parsing
- `safeJsonStringify(obj, fallback)` - Safe JSON stringification
- `createError(message, code, details)` - Create structured errors

### `validation.helper.js`

Contains advanced validation helper functions with rule-based validation:

#### Basic Validation Functions

- `isValidPhone(inputtxt)` - US phone number validation
- `isValidEmail(inputtxt)` - Email format validation
- `isValidUrl(string)` - URL validation using WHATWG URL constructor
- `isValidCorporateEmail(inputtxt)` - Corporate email validation (excludes public providers)
- `isValidUUID(uuid)` - UUID format validation
- `isValidSlug(slug)` - URL slug validation
- `isAlpha(str)` - Letters only validation
- `isAlphanumeric(str)` - Letters and numbers only

#### Data Type Validation

- `isBooleanLike(value)` - Boolean-like value validation (true/false/0/1)
- `toNumber(value)` - Convert to number or return null
- `parseDate(input)` - Parse date or return null
- `isValidDate(date)` - Date validation

#### Rule-Based Validation System

The `validate(data, rules)` function provides a powerful rule-based validation system:

```javascript
const rules = {
  name: 'required|min-length:3|max-length:50|label:Full Name',
  email: 'required|email|label:Email Address',
  age: 'required|int|min:18|max:100|label:Age',
  phone: 'phone|label:Phone Number',
  website: 'url|label:Website',
  status: 'required|values:active,inactive|label:Status',
};

const result = ValidationHelper.validate(userData, rules);
```

#### Available Validation Rules

- `required` - Field must be present and non-empty
- `int` - Integer validation
- `float` - Numeric validation (decimals allowed)
- `phone` - Phone number format validation
- `email` - Email format validation
- `company-email` - Corporate email validation
- `url` - URL format validation
- `uuid` - UUID format validation
- `slug` - URL slug validation
- `alpha` - Letters only
- `alphanumeric` - Letters and numbers only
- `boolean` - Boolean-like values
- `date` - Date validation
- `min:x` - Minimum numeric value
- `max:x` - Maximum numeric value
- `min-length:x` - Minimum string length
- `max-length:x` - Maximum string length
- `values:a,b,c` - Must be one of listed values
- `not-in:a,b,c` - Must not be any of listed values
- `between:min,max` - Numeric range validation
- `before:YYYY-MM-DD` - Date must be before given date
- `after:YYYY-MM-DD` - Date must be after given date
- `required_if:field,value` - Required when another field equals value
- `exists:table.column` - Value must exist in database
- `unique:table.column` - Value must be unique in database

### `terms.helper.js`

Contains business logic helper functions for terms management:

#### Term Operations

- `getTermTypeIDWithTerm(termText, termTypeSlug)` - Get term type ID by term text and type slug
- `getTermIDWithTerm(termText)` - Get term ID by term text
- `getTermTypeIDWithSlug(termTypeSlug)` - Get term type ID by slug
- `setTermType(termText, termTypeSlug, parent, priority, description)` - Create or update term type
- `checkUniqueTerm(termText, termId)` - Check if term is unique

#### Term Retrieval

- `getTermsWithTermTypeSlug(termTypeSlug, parent, isActive)` - Get terms by type slug
- `getTermTypesWithSlug(termTypeSlug, parent, isActive)` - Get term types by slug
- `getAllTermsByType(termTypeSlug, parent, isActive)` - Get all terms by type
- `getTermHierarchy(termTypeSlug, parent)` - Get term hierarchy

#### Term Management

- `updateTermType(termTypeId, data)` - Update term type
- `deleteTermType(termTypeId, userId)` - Soft delete term type
- `restoreTermType(termTypeId, userId)` - Restore deleted term type
- `getTermTypeDetails(termTypeId)` - Get detailed term type information

## Usage

### Basic Import

```javascript
const GeneralHelper = require('@/helpers/general.helper');
const { ValidationHelper } = require('@/helpers/validation.helper');
const { TermsHelper } = require('@/helpers/terms.helper');
```

### JWT & Authentication Examples

```javascript
// JWT Operations (no secret key needed - uses ENV internally)
const token = GeneralHelper.generateJWT({ USER_ID: 123, email: 'user@example.com' });
const verification = GeneralHelper.verifyJWT(token);

if (verification.success) {
  console.log('User ID:', verification.payload.USER_ID);
} else {
  console.log('Token invalid:', verification.message);
}

// Password Security
const hashedPassword = GeneralHelper.hashPassword('userPassword123');
const isValidPassword = GeneralHelper.verifyPassword('userPassword123', hashedPassword);

// API Key Generation
const apiKey = GeneralHelper.generateApiKey('prod', 32); // prod_abc123...
```

### Request Handling Examples

```javascript
// In Controllers/Middleware
const requestId = GeneralHelper.generateRequestId('api');
const clientIp = GeneralHelper.getClientIp(req);
const userAgent = GeneralHelper.parseUserAgent(req.headers['user-agent']);

// Pagination
const pagination = GeneralHelper.extractPaginationParams(req.query, 10, 100);
// Returns: { page: 1, limit: 10, offset: 0 }

// Validation
const validation = GeneralHelper.validateRequiredFields(req.body, ['email', 'password']);
if (!validation.isValid) {
  return res.status(400).json({ error: validation.message });
}
```

### Data Transformation Examples

```javascript
// Database to API Response
const dbUser = { id: 1, email: 'user@example.com', password: 'hash', created_at: new Date() };
const apiUser = GeneralHelper.transformDbRow(dbUser, ['password']);
// Returns: { id: 1, email: 'user@example.com', created_at: '2023-...' }

// Case Conversion
const dbData = GeneralHelper.camelToSnakeCase({ firstName: 'John', lastName: 'Doe' });
// Returns: { first_name: 'John', last_name: 'Doe' }

const apiData = GeneralHelper.snakeToCamelCase({ first_name: 'John', last_name: 'Doe' });
// Returns: { firstName: 'John', lastName: 'Doe' }
```

### Security & Validation Examples

```javascript
// Sensitive Data Masking
const maskedEmail = GeneralHelper.maskSensitiveData('user@example.com', 2, 2);
// Returns: 'us*********om'

const maskedPhone = GeneralHelper.maskSensitiveData('+1234567890', 3, 2);
// Returns: '+12******90'

// Phone Number Validation
const phoneResult = GeneralHelper.normalizePhoneNumber('9876543210');
// Returns: { isValid: true, normalized: '+919876543210', local: '9876543210' }

// Email Validation
const isValidEmail = GeneralHelper.isValidEmail('user@example.com'); // true

// Source Validation
const isValidSource = GeneralHelper.isValidSource('android', ['web', 'android', 'ios']); // true
```

### Error Handling Examples

```javascript
// Structured Error Creation
const error = GeneralHelper.createError('User not found', 'USER_NOT_FOUND', { userId: 123, requestId: 'req_abc123' });

// Safe JSON Operations
const data = GeneralHelper.safeJsonParse(jsonString, {});
const jsonStr = GeneralHelper.safeJsonStringify(object, '{}');

// Environment Checks
if (GeneralHelper.isProduction()) {
  // Production-specific logic
}
```

### File & Utility Examples

```javascript
// File Operations
const filename = GeneralHelper.generateUniqueFilename('document.pdf', 'upload');
// Returns: 'upload_1640995200000_abc123_document.pdf'

const isValidFile = GeneralHelper.isValidFileType('image.jpg', ['jpg', 'png', 'gif']);
const fileSize = GeneralHelper.formatFileSize(1024000); // '1000 KB'

// OTP Generation
const otp = GeneralHelper.generateOTP(6); // '123456'
const alphaOtp = GeneralHelper.generateOTP(8, true); // 'A1B2C3D4'

// Array Operations
const uniqueItems = GeneralHelper.unique([1, 2, 2, 3, 3, 4]); // [1, 2, 3, 4]
const chunks = GeneralHelper.chunk([1, 2, 3, 4, 5, 6], 2); // [[1, 2], [3, 4], [5, 6]]
```

### Advanced Usage in Services

```javascript
// In Auth Service
class AuthService {
  static async login(credentials) {
    const requestId = GeneralHelper.generateRequestId('login');

    // Validate input
    const validation = GeneralHelper.validateRequiredFields(credentials, ['email', 'password']);
    if (!validation.isValid) {
      return GeneralHelper.createError(validation.message, 'VALIDATION_ERROR');
    }

    // Process login...
    const user = await this.findUser(credentials.email);
    const token = GeneralHelper.generateJWT(
      {
        USER_ID: user.id,
        requestId,
      },
      {
        expiresIn: '24h',
      }
    );

    return {
      user: GeneralHelper.transformDbRow(user, ['password']),
      token,
    };
  }
}
```

## Key Features & Improvements

### Centralized JWT Management

- **Consistent Operations**: Standardized JWT generation and verification
- **Enhanced Security**: Built-in token validation and expiration checking

### Request Tracking & Observability

- **Unique Request IDs**: Every request gets a trackable identifier
- **Correlation IDs**: Distributed tracing support
- **Performance Monitoring**: Request duration tracking
- **Client Information**: IP, User-Agent parsing for security

### Enhanced Security

- **Data Masking**: Automatic sensitive data protection in logs
- **Input Validation**: Multi-layer validation with detailed error messages
- **CSRF Protection**: Token generation and verification
- **Rate Limiting**: Key generation for rate limiting implementations

### Data Transformation

- **Database Integration**: Seamless DB row to API response conversion
- **Case Conversion**: Automatic camelCase ↔ snake_case conversion
- **Field Filtering**: Remove sensitive fields from responses
- **Data Sanitization**: Clean and validate input data

### Developer Experience

- **Comprehensive Validation**: Required field validation with detailed feedback
- **Error Handling**: Structured error objects with context
- **Environment Awareness**: Production/development specific behaviors
- **Type Safety**: Consistent return types and error handling

## Integration Examples

### In Controllers

```javascript
const authController = {
  async login(req, res) {
    const requestId = GeneralHelper.generateRequestId('login');
    const clientIp = GeneralHelper.getClientIp(req);

    // Enhanced validation
    const validation = GeneralHelper.validateRequiredFields(req.body, ['email', 'password']);
    if (!validation.isValid) {
      return response(GeneralHelper.createError(validation.message, 'VALIDATION_ERROR'), res);
    }

    // Generate JWT (no secret needed)
    const token = GeneralHelper.generateJWT({ USER_ID: user.id }, { expiresIn: '24h' });

    return response({ user: GeneralHelper.transformDbRow(user), token }, res);
  },
};
```

### In Middleware

```javascript
const authMiddleware = (req, res, next) => {
  const token = GeneralHelper.extractTokenFromHeader(req.headers.authorization);
  const verification = GeneralHelper.verifyJWT(token);

  if (!verification.success) {
    return response(GeneralHelper.createError('Invalid token', 'INVALID_TOKEN'), res);
  }

  req.user = verification.payload;
  next();
};
```

### In Services

```javascript
class UserService {
  static async createUser(userData) {
    const requestId = GeneralHelper.generateRequestId('user_create');

    // Validate and sanitize
    const validation = GeneralHelper.validateRequiredFields(userData, ['email', 'password']);
    const sanitized = GeneralHelper.removeEmptyValues(userData);

    // Transform for database
    const dbData = GeneralHelper.camelToSnakeCase(sanitized);

    // Hash password
    dbData.password = GeneralHelper.hashPassword(userData.password);

    const user = await UserModel.create(dbData);
    return GeneralHelper.transformDbRow(user, ['password']);
  }
}
```

## Best Practices

### 1. **Always Use Request Tracking**

```javascript
// Generate request ID at the start of operations
const requestId = GeneralHelper.generateRequestId('operation_name');
```

### 2. **Mask Sensitive Data in Logs**

```javascript
logger.info('User login', {
  email: GeneralHelper.maskSensitiveData(email, 2, 2),
  ip: GeneralHelper.maskSensitiveData(clientIp, 3, 0),
});
```

### 3. **Validate Before Processing**

```javascript
const validation = GeneralHelper.validateRequiredFields(data, requiredFields);
if (!validation.isValid) {
  return GeneralHelper.createError(validation.message, 'VALIDATION_ERROR');
}
```

### 4. **Transform Data Consistently**

```javascript
// For API responses
const apiData = GeneralHelper.transformDbRow(dbRow, ['password', 'deleted_at']);

// For database operations
const dbData = GeneralHelper.camelToSnakeCase(apiData);
```

### 5. **Use Structured Errors**

```javascript
return GeneralHelper.createError('Operation failed', 'OPERATION_ERROR', { requestId, userId, details: error.message });
```

## Separation from Utils

Helper functions are separated from core utilities to:

- Keep business logic helpers separate from infrastructure utilities
- Improve code organization and maintainability
- Make it easier to locate and manage helper functions
- Follow separation of concerns principles
- Provide consistent patterns across the application
