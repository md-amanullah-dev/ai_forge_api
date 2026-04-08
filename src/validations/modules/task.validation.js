const Joi = require('joi');

const { createReqSchema, strReq, strOpt, numOpt } = require('./common.validation');

const taskSchema = createReqSchema({
  title: strReq('Title'),
  description: strOpt('Description'),
  due_date: numOpt('Due Date'),
  priority: strOpt('Priority').valid('low', 'medium', 'high', 'urgent'),
  status: strOpt('Status').valid('pending', 'in_progress', 'completed', 'blocked', 'cancelled'),
  task_type: strOpt('Task Type').valid('personal', 'team', 'project'),
  estimated_hours: numOpt('Estimated Hours'),
  actual_hours: numOpt('Actual Hours'),
  completion_percentage: numOpt('Completion Percentage'),
  team_id: numOpt('Team ID'),
  parent_task_id: numOpt('Parent Task ID'),
  tags: Joi.array().items(Joi.string().required()).optional().allow(null),
  metadata: Joi.object().optional().allow(null),
  is_recurring: Joi.boolean().optional().allow(null),
  recurrence_pattern: strOpt('Recurrence Pattern'),
  next_recurrence_date: numOpt('Next Recurrence At UNIX Timestamp'),
});

const updateTaskSchema = createReqSchema({
  title: strOpt('Title'),
  description: strOpt('Description'),
  due_date: numOpt('Due Date'),
  priority: strOpt('Priority').valid('low', 'medium', 'high', 'urgent'),
  status: strOpt('Status').valid('pending', 'in_progress', 'completed', 'blocked', 'cancelled'),
  task_type: strOpt('Task Type').valid('personal', 'team', 'project'),
  estimated_hours: numOpt('Estimated Hours'),
  actual_hours: numOpt('Actual Hours'),
  completion_percentage: numOpt('Completion Percentage'),
  team_id: numOpt('Team ID'),
  parent_task_id: numOpt('Parent Task ID'),
  tags: Joi.array().items(Joi.string().required()).optional().allow(null),
  metadata: Joi.object().optional().allow(null),
  is_recurring: Joi.boolean().optional().allow(null),
  recurrence_pattern: strOpt('Recurrence Pattern'),
  next_recurrence_date: numOpt('Next Recurrence At UNIX Timestamp'),
});

module.exports = {
  taskSchema,
  updateTaskSchema,
};
