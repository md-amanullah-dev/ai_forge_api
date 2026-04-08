# Logger System

A comprehensive logging and debugging system for the application.

## Features

- **Multiple Log Levels**: ERROR, WARN, INFO, DEBUG, TRACE
- **Console & File Logging**: Colored console output and file persistence
- **Module-specific Loggers**: Create loggers for specific modules
- **Debug Utilities**: Development debugging tools
- **Request Logging**: HTTP request/response logging
- **Specialized Loggers**: Auth, Database, Business, Performance, Security
- **Data Sanitization**: Automatic removal of sensitive information
- **Environment-aware**: Different behavior for development/production
- **Explicit toggles**: Disable logging/debug via env in any environment

## Quick Start

### Basic Usage

```javascript
const { logger } = require('@/logger');

// Basic logging
logger.info('Application started');
logger.error('Something went wrong', { error: 'details' });
logger.debug('Debug information', { data: 'value' });
```

### Module-specific Logger

```javascript
const { createModuleLogger } = require('@/logger');

const logger = createModuleLogger('UserService');

logger.info('User created', { userId: 123 });
logger.error('Failed to create user', { error: 'Database connection failed' });
```

### Debug Utilities

```javascript
const { debug, createModuleDebugger } = require('@/logger');

// General debug
debug.log('Debug message', { data: 'value' });
debug.error('Error occurred', error);
debug.memory(); // Log memory usage
debug.environment(); // Log environment info

// Module-specific debug
const moduleDebug = createModuleDebugger('AuthService');
moduleDebug.log('Login attempt', { username: 'user@example.com' });
```

## Log Levels

| Level | Description            | Usage                                   |
| ----- | ---------------------- | --------------------------------------- |
| ERROR | Error conditions       | System errors, exceptions               |
| WARN  | Warning conditions     | Deprecated features, recoverable errors |
| INFO  | Informational messages | General application flow                |
| DEBUG | Debug-level messages   | Detailed information for debugging      |
| TRACE | Trace-level messages   | Very detailed information               |

## Configuration

### Environment Variables

```bash
# Master switches
LOG_ENABLED=true        # Set to false to disable ALL logging
DEBUG_ENABLED=true      # Set to false to disable debug utilities

# Set log level (ERROR, WARN, INFO, DEBUG, TRACE, OFF)
LOG_LEVEL=DEBUG         # Use OFF to silence all logs regardless of env

# Environment affects defaults only (can be overridden by flags above)
NODE_ENV=development    # Default: console logging on, debug on
NODE_ENV=production     # Default: console logging off; file logging on when enabled

# Quick examples
LOG_ENABLED=false
DEBUG_ENABLED=true
# or to keep enabled but quiet:
# LOG_LEVEL=OFF
```

### Logger Configuration

```javascript
const { Logger, LoggerConfig } = require('./src/logger');

const config = new LoggerConfig();
config.level = LogLevel.DEBUG;
config.enableConsole = true;
config.enableFile = true;
config.logDir = './logs';

const logger = new Logger(config);
```

## Specialized Loggers

### HTTP Request Logging

```javascript
const { requestLogger } = require('@/logger');

// Use as Express middleware
app.use(requestLogger);
```

### Authentication Logging

```javascript
const { authLogger } = require('@/logger');

authLogger.login(userId, true, { email: 'user@example.com' });
authLogger.logout(userId, { sessionDuration: '2h' });
authLogger.tokenRefresh(userId, true);
authLogger.passwordReset(userId, true);
```

### Database Logging

```javascript
const { dbLogger } = require('@/logger');

dbLogger.log('SELECT', 'users', 'SELECT * FROM users WHERE id = ?', 150, null);
dbLogger.log('INSERT', 'users', 'INSERT INTO users...', 200, error);
```

### Business Logic Logging

```javascript
const { businessLogger } = require('@/logger');

businessLogger.log('User Registration', { userId: 123, source: 'web' });
businessLogger.log('Payment Processed', { amount: 100, currency: 'USD' });
```

### Performance Logging

```javascript
const { performanceLogger } = require('@/logger');

performanceLogger.log('Database Query', 150, { table: 'users', operation: 'SELECT' });
performanceLogger.log('API Response', 300, { endpoint: '/api/users' });
```

### Security Logging

```javascript
const { securityLogger } = require('@/logger');

securityLogger.log('Failed Login Attempt', { ip: '192.168.1.1', username: 'admin' });
securityLogger.log('Suspicious Activity', { userId: 123, action: 'multiple_failed_logins' });
```

## File Structure

```
logs/
├── error.log    # ERROR level logs
├── warn.log     # WARN level logs
├── info.log     # INFO level logs
├── debug.log    # DEBUG level logs
└── trace.log    # TRACE level logs
```

## Data Sanitization

The logger automatically sanitizes sensitive data:

```javascript
// Input
const userData = {
  name: 'John Doe',
  email: 'john@example.com',
  password: 'secret123',
  token: 'abc123',
};

// Logged output (password and token are redacted)
logger.info('User data', userData);
// Output: User data {"name":"John Doe","email":"john@example.com","password":"[REDACTED]","token":"[REDACTED]"}
```

## Examples

### Service Layer Logging

```javascript
const { createModuleLogger, dbLogger } = require('../logger');
const DB = require('@/utils/dbClass.util');

class UserService {
  constructor() {
    this.logger = createModuleLogger('UserService');
    this.db = new DB('users');
  }

  async createUser(userData) {
    this.logger.debug('Creating user', { email: userData.email });

    try {
      const start = Date.now();
      const result = await this.db.insert(userData);
      const duration = Date.now() - start;

      dbLogger.log('INSERT', 'users', 'INSERT INTO users...', duration);

      this.logger.info('User created successfully', { userId: result.insertId });
      return result;
    } catch (error) {
      this.logger.error('Failed to create user', { error: error.message });
      throw error;
    }
  }
}
```

### Controller Logging

```javascript
const { createModuleLogger, authLogger } = require('../logger');
const { AuthService } = require('../services');
const { authenticateHeaders, authenticateUserToken } = require('../middleware');

const logger = createModuleLogger('AuthController');

const login = async (req, res) => {
  logger.debug('Login request received', {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  try {
    const result = await AuthService.login(req.body);

    if (result.error) {
      authLogger.login(null, false, {
        reason: result.message,
        ip: req.ip,
      });
      return response(result, res);
    }

    authLogger.login(result.payload.userDetails.ID, true, {
      email: result.payload.userDetails.email,
      ip: req.ip,
    });

    return response(result, res);
  } catch (error) {
    logger.error('Login controller error', { error: error.message });
    return response({ error: 'INTERNAL_SERVER_ERROR' }, res);
  }
};
```

### Error Handling

```javascript
const { logger, errorLogger } = require('@/logger');

// Use as Express error middleware
app.use(errorLogger);

// Manual error logging
try {
  // Some operation
} catch (error) {
  logger.error('Operation failed', {
    error: error.message,
    stack: error.stack,
    context: 'UserService.createUser',
  });
}
```

## Best Practices

1. **Use appropriate log levels**

   - ERROR: System errors, exceptions
   - WARN: Recoverable errors, deprecated usage
   - INFO: Important business events
   - DEBUG: Detailed debugging information
   - TRACE: Very detailed execution flow

2. **Include context**

   ```javascript
   logger.info('User login', { userId: 123, ip: '192.168.1.1' });
   ```

3. **Sanitize sensitive data**

   ```javascript
   logger.debug('User data', {
     ...userData,
     password: '[REDACTED]',
   });
   ```

4. **Use module-specific loggers**

   ```javascript
   const logger = createModuleLogger('UserService');
   ```

5. **Log performance metrics**

   ```javascript
   const start = Date.now();
   // ... operation
   performanceLogger.log('Database Query', Date.now() - start);
   ```

6. **Handle errors gracefully**
   ```javascript
   try {
     // operation
   } catch (error) {
     logger.error('Operation failed', { error: error.message });
     // handle error
   }
   ```

## Migration from console.log

### Before

```javascript
console.log('User created:', userData);
console.error('Error:', error);
```

### After

```javascript
const { createModuleLogger } = require('../logger');
const logger = createModuleLogger('UserService');

logger.info('User created', userData);
logger.error('Error occurred', { error: error.message });
```

## Performance Considerations

- **Production (default)**: Console logging disabled, file logging only (unless overridden)
- **Development (default)**: Both console and file logging enabled (unless overridden)
- **Master switches**: `LOG_ENABLED=false` disables both console and file logging; `LOG_LEVEL=OFF` also silences logs
- **Log rotation**: Automatic file size management
- **Async operations**: Non-blocking log writes
- **Memory usage**: Minimal memory footprint
