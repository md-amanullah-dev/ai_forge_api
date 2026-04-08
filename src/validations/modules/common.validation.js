const Joi = require('joi');

const commonMessages = {
  'string.empty': '{#label} is required.',
  'any.required': '{#label} is required.',
  'string.pattern.base': '{#label} has an invalid format.',
  'string.base': '{#label} is required.',
};

// Helper for creating error messages
const createMessages = (messages) => {
  const label = messages.label || 'Field'; // Default to 'Field' if no label is provided.
  const formattedMessages = { ...messages };
  delete formattedMessages.label; // Remove the label key from the final messages.

  // Replace {#label} placeholders with the actual label.
  Object.keys(formattedMessages).forEach((key) => {
    formattedMessages[key] = formattedMessages[key].replace('{#label}', label);
  });

  return formattedMessages;
};

const createReqSchema = (fields) =>
  Joi.object(fields)
    .required()
    .messages(createMessages({ ...commonMessages }));

const createOptSchema = (fields) =>
  Joi.object(fields)
    .optional()
    .messages(createMessages({ ...commonMessages }));

const wordLimit = (maxLimit) => (value, helpers) => {
  if (typeof value !== 'string') {
    return value;
  }

  const words = value.trim().split(/\s+/);
  if (words.length > maxLimit) {
    return helpers.error('string.wordLimit', { limit: maxLimit });
  }
  return value;
};

// Common reusable validators
const uriOpt = (label) =>
  Joi.string()
    .uri()
    .optional()
    .allow('', null)
    .label(label)
    .messages(createMessages({ ...commonMessages, label }));

const uriReq = (label) =>
  Joi.string()
    .uri()
    .required()
    .label(label)
    .messages(createMessages({ ...commonMessages, label }));

const strOpt = (label) =>
  Joi.string()
    .optional()
    .allow('', null)
    .label(label)
    .messages(createMessages({ ...commonMessages, label }));

const strReq = (label) =>
  Joi.string()
    .required()
    .label(label)
    .messages(createMessages({ ...commonMessages, label }));

const uuidReq = (label) =>
  Joi.string()
    .uuid()
    .required()
    .label(label)
    .messages(createMessages({ ...commonMessages, label }));

const uuidOpt = (label) =>
  Joi.string()
    .uuid()
    .optional()
    .allow('', null)
    .label(label)
    .messages(createMessages({ ...commonMessages, label }));

const numReq = (label, validValues) => {
  let schema = Joi.number().required().label(label);
  return validValues
    ? schema.valid(...validValues).messages(createMessages({ ...commonMessages, label }))
    : schema.messages(createMessages({ ...commonMessages, label }));
};

const numOpt = (label) =>
  Joi.number()
    .optional()
    .allow(0, null)
    .label(label)
    .messages(createMessages({ ...commonMessages, label }));

const emailSchema = Joi.string()
  .email({ tlds: { allow: false } })
  .required()
  .messages({
    'string.empty': 'Email is required.',
    'string.email': 'Please enter a valid email address.',
    'any.required': 'Email is required.',
  });

const phoneSchema = Joi.string()
  .required()
  .length(10)
  .pattern(/^\d{10}$/)
  .messages({
    'string.empty': 'Phone number is required.',
    'string.pattern.base': 'Phone number must be a 10-digit number.',
    'string.length': 'Phone number must be exactly 10 digits long.',
    'any.required': 'Phone number is required.',
  });

const passwordSchema = Joi.string().min(8).pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])')).required().messages({
  'string.empty': 'Password is required.',
  'string.min': 'Password must be at least 8 characters long.',
  'string.pattern.base':
    'Password must include at least one uppercase letter, one lowercase letter, one number, and one special character.',
  'any.required': 'Password is required.',
});

const idSchema = createReqSchema({
  ID: numReq('ID'),
});

module.exports = {
  createMessages,
  createReqSchema,
  createOptSchema,
  strOpt,
  strReq,
  numReq,
  numOpt,
  uriOpt,
  uriReq,
  uuidOpt,
  uuidReq,
  wordLimit,
  commonMessages,
  phoneSchema,
  emailSchema,
  passwordSchema,
  idSchema,
};
