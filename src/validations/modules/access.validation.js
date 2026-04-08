const Joi = require('joi');

const { createReqSchema, strReq, strOpt, emailSchema, numReq } = require('./common.validation');

const modulePermissionSchema = Joi.object({
  module_id: numReq('Module ID'),
  a_add: Joi.boolean().default(false).label('Can Add'),
  a_edit: Joi.boolean().default(false).label('Can Edit'),
  a_delete: Joi.boolean().default(false).label('Can Delete'),
  a_view: Joi.boolean().default(false).label('Can View'),
  a_full: Joi.boolean().default(false).label('Full Access'),
});

const permissionSchema = Joi.object({
  role_id: numReq('Role ID'),
  // Allow both flat and grouped formats
  module_id: Joi.number().integer().positive().optional().label('Module ID'),
  modules: Joi.array().items(modulePermissionSchema).optional().label('Modules'),
  a_add: Joi.boolean().default(false).label('Can Add'),
  a_edit: Joi.boolean().default(false).label('Can Edit'),
  a_delete: Joi.boolean().default(false).label('Can Delete'),
  a_view: Joi.boolean().default(false).label('Can View'),
  a_full: Joi.boolean().default(false).label('Full Access'),
}).xor('module_id', 'modules'); // Either flat or grouped

const accessSchema = createReqSchema({
  username: strReq('Username').max(50),
  email: emailSchema.required().max(100),
  password: strReq('Password').min(8),
  first_name: strOpt('First Name').max(50),
  last_name: strOpt('Last Name').max(50),
  phone: strOpt('Phone').max(20),
  avatar_url: strOpt('Avatar URL').uri(),
  permissions: Joi.array().items(permissionSchema).optional().label('Permissions'),
});

const updateAccessSchema = createReqSchema({
  username: strOpt('Username').max(50),
  email: emailSchema.optional().max(100),
  password: strOpt('Password').min(8),
  first_name: strOpt('First Name').max(50),
  last_name: strOpt('Last Name').max(50),
  phone: strOpt('Phone').max(20),
  avatar_url: strOpt('Avatar URL').uri(),
  permissions: Joi.array().items(permissionSchema).optional().label('Permissions'),
});

const updateStatusSchema = createReqSchema({
  is_active: Joi.boolean().required().label('Is Active'),
});

module.exports = {
  accessSchema,
  updateAccessSchema,
  updateStatusSchema,
};
