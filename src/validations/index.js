const commonValidators = require('./modules/common.validation');

const validateInput = (schema, data) => {
  const { error } = schema.validate(data, { abortEarly: false });

  if (!error) return null;

  // Extract and clean error messages
  return error.details.map(
    (detail) => detail.message.replace(/['"]+/g, '') // Remove unnecessary quotes
  );
};

module.exports = {
  validateInput,
  taskSchema: {
    create: require('./modules/task.validation').taskSchema,
    update: require('./modules/task.validation').updateTaskSchema,
  },
  teamSchema: {
    create: require('./modules/team.validation').teamSchema,
    update: require('./modules/team.validation').teamSchema,
  },
  teamMemberSchema: {
    create: require('./modules/team.validation').teamMemberSchema,
    update: require('./modules/team.validation').teamMemberSchema,
  },
  taskAssignmentSchema: {
    create: require('./modules/taskAssignment.validation').taskAssignmentSchema,
    update: require('./modules/taskAssignment.validation').taskAssignmentSchema,
  },
  userSchema: {
    update: require('./modules/user.validation').updateProfileSchema,
  },
  accessSchema: {
    create: require('./modules/access.validation').accessSchema,
    update: require('./modules/access.validation').updateAccessSchema,
    status: require('./modules/access.validation').updateStatusSchema,
  },
  common: { phone: commonValidators.phoneSchema, email: commonValidators.emailSchema, ID: commonValidators.idSchema },
};
