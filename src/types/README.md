# Types and Validation System

## Overview

This directory contains the unified type system and validation framework for the Node.js API base project. The system eliminates code redundancy by providing a single, flexible validation approach that works with all interfaces.

## Best Practices & Patterns

### Validation Flow Pattern

```js
API Request → Joi (Route) → Controller → DB Rules (Service) → Database → Type Validation (Service) → Response
```

### Joi at Route Level - Input validation and sanitization

- DB Rules at Service Level - Business logic and database constraints
- Type/Interface at Service Level - Data integrity and type safety
- This approach provides complete validation coverage without redundancy, ensuring your application is both secure and maintainable. Each validation type serves a specific purpose and works together to create a robust validation strategy.
- The key is using them together strategically rather than choosing one over the others - they complement each other perfectly!

## Files

### Core Files

- **`interfaces.js`** - Interface definitions for all data structures
- **`generic-validator.js`** - Universal validator that can validate any object against any interface
- **`unified-validators.js`** - All validation functions using the generic validator
- **`index.js`** - Main export file for all types and validators
- **`validation-examples.js`** - Comprehensive examples of how to use the validation system

### Supporting Files

- **`enums.js`** - Application enums and constants
- **`README.md`** - This documentation file

## Key Features

### Universal Validation

```javascript
const { validateByInterfaceName } = require('@/types');

// One function validates everything!
const result = validateByInterfaceName('IUser', userData);
if (!result.isValid) {
  console.log('Errors:', result.errors);
}
```

### Better Error Messages

```javascript
// Old: Just true/false
const isValid = validateUser(userData);

// New: Detailed errors
const result = validateByInterfaceName('IUser', userData);
// result.errors = ['Property email: Invalid email format', 'Property phone: Phone must be 10 digits']
```

### Easy Custom Validators

```javascript
const IProduct = {
  id: 'number',
  name: 'string',
  price: 'number',
};

const customValidators = {
  price: (value) => value > 0 || 'Price must be positive',
};

const { createDetailedValidator } = require('@/types/generic-validator');
const validateProduct = createDetailedValidator(IProduct, { customValidators });
```

## Available Validators

All validators are available through the main types export:

```javascript
const {
  // Individual validators (backward compatible)
  validateUser,
  validateMailRequest,
  validateJWTPayload,
  validateBaseResponse,
  validatePaginationInfo,
  validateFileUpload,
  validateTerm,
  validateTermType,
  validateAnalyticsData,
  validateSendResetLinkRequest,

  // Universal validator
  validateByInterfaceName,

  // Response creators
  createAPIResponse,
  createErrorResponse,

  // Enhanced interfaces
  EnhancedInterfaces,
} = require('@/types');
```

## Advanced Features

### Strict Validation

```javascript
// Reject objects with extra properties
const result = validateByInterfaceName('IUser', userData, { strict: true });
```

### Allow Missing Fields

```javascript
// Allow partial objects (useful for updates)
const result = validateByInterfaceName('IUser', partialData, { allowMissing: true });
```

### Custom Field Validators

```javascript
const customValidators = {
  email: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || 'Invalid email',
  age: (value) => value >= 18 || 'Must be 18 or older',
};

const result = validateByInterfaceName('IUser', userData, { customValidators });
```

### Validate Multiple Objects

```javascript
const { validateMultiple } = require('@/types/generic-validator');

const users = [user1, user2, user3];
const result = validateMultiple(users, EnhancedInterfaces.IUser);
console.log('All valid:', result.isValid);
console.log('Errors:', result.errors);
```

## Benefits

1. **90% Less Code** - No more repetitive validation functions
2. **Better Error Messages** - Know exactly what's wrong with detailed field-level errors
3. **Easier Maintenance** - Add new interfaces without writing new validators
4. **More Flexible** - Options for strict validation, missing fields, custom validators
5. **Type Safety** - Better type definitions with union types
6. **Consistent** - Same validation approach across the entire application

## Usage Examples

### In Controllers

```javascript
const { validateByInterfaceName } = require('@/types');

const validation = validateByInterfaceName('IUser', req.body);
if (!validation.isValid) {
  return res.status(400).json({
    error: 'Invalid user data',
    details: validation.errors,
  });
}
```

### In Services

```javascript
const { validateByInterfaceName } = require('@/types');

const validation = validateByInterfaceName('IMailRequest', mailData);
if (!validation.isValid) {
  throw new Error(`Invalid mail request: ${validation.errors.join(', ')}`);
}
```

### Creating New Interfaces

```javascript
// 1. Define the interface
const INewFeature = {
  id: 'number',
  name: 'string',
  config: 'object | null',
  isActive: 'boolean',
};

// 2. Add custom validators if needed
const customValidators = {
  name: (value) => value.length > 0 || 'Name cannot be empty',
};

// 3. Create the validator
const { createDetailedValidator } = require('@/types/generic-validator');
const validateNewFeature = createDetailedValidator(INewFeature, { customValidators });

// 4. Use it
const result = validateNewFeature(newFeatureData);
```

## Testing

Run the examples to see the validation system in action:

```javascript
const { runAllExamples } = require('@/types/validation-examples');
runAllExamples();
```

This will demonstrate all the different ways to use the validation system with real examples.
