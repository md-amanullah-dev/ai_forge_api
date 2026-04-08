const Joi = require('joi');

const { createReqSchema, strOpt, phoneSchema, emailSchema, strReq } = require('./common.validation');

const updateProfileSchema = createReqSchema({
  first_name: strReq('First Name'),
  last_name: strOpt('Last Name'),
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  avatar_url: strOpt('Avatar URL').uri(),
});

module.exports = {
  updateProfileSchema,
};
