const Joi = require('joi');

const { MessageCode } = require('@/types');

const { response } = require('@/utils/response.util');

/**
 * Generic validation middleware.
 * Supports either:
 *  - a Joi schema for req.body
 *  - an object with optional { body, params, query } Joi schemas
 */
const validate = (schema, options = { abortEarly: false, stripUnknown: true }) => {
  return async (req, res, next) => {
    try {
      // If schema looks like a Joi schema, assume it validates req.body
      if (schema && typeof schema.validateAsync === 'function') {
        const validatedBody = await schema.validateAsync(req.body, options);
        req.body = validatedBody;
        return next();
      }

      // Otherwise, treat schema as a composite of body/params/query
      const composite = Joi.object({
        body: schema?.body ? schema.body : Joi.any().optional(),
        params: schema?.params ? schema.params : Joi.any().optional(),
        query: schema?.query ? schema.query : Joi.any().optional(),
      });

      const validated = await composite.validateAsync({ body: req.body, params: req.params, query: req.query }, options);

      if (Object.prototype.hasOwnProperty.call(validated, 'body')) req.body = validated.body;
      if (Object.prototype.hasOwnProperty.call(validated, 'params')) req.params = validated.params;
      if (Object.prototype.hasOwnProperty.call(validated, 'query')) req.query = validated.query;

      return next();
    } catch (err) {
      const messages = err?.details ? err.details.map((d) => d.message.replace(/['"]+/g, '')) : [err?.message || 'Validation failed'];
      return response({ error: MessageCode.VALIDATION_ERROR, message: messages }, res);
    }
  };
};

module.exports = { validate };
