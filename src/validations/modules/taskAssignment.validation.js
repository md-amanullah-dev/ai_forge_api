const Joi = require('joi');

const { createReqSchema, strOpt, numReq } = require('./common.validation');

const taskAssignmentSchema = createReqSchema({
  user_id: numReq('User ID'),
  is_primary_assignee: Joi.boolean().optional().allow(null),
  notes: strOpt('Notes'),
});

module.exports = {
  taskAssignmentSchema,
};
