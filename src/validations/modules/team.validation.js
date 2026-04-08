const Joi = require('joi');

const { createReqSchema, strReq, strOpt, numOpt, numReq } = require('./common.validation');

const teamSchema = createReqSchema({
  name: strReq('Team Name'),
  description: strOpt('Description'),
  manager_id: numOpt('Manager ID'),
  is_active: Joi.boolean().optional().allow(null),
});

const teamMemberSchema = createReqSchema({
  user_id: numReq('User ID'),
  role_in_team: strOpt('Role in Team').valid('member', 'lead', 'deputy'),
  is_active: Joi.boolean().optional().allow(null),
});

module.exports = {
  teamSchema,
  teamMemberSchema,
};
