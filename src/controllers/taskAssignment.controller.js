const { MessageCode } = require('@/types');

const { validateInput, taskAssignmentSchema } = require('@/validations');

const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('TaskAssignmentController');

const { TaskAssignmentService } = require('@/services');

// Assign task to user(s)
const assignTaskAsync = async (req, res) => {
  try {
    const { taskId } = req.params;

    // Check if task ID is invalid
    if (taskId && (taskId === ':taskId' || taskId < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid task ID' }, res);
    }

    const vErrors = validateInput(taskAssignmentSchema.create, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const assignmentData = { ...req.body, assigned_by: req.decoded?.ID };
    const rsData = await TaskAssignmentService.assignTaskAsync(taskId, assignmentData);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Task assigned successfully');
  } catch (error) {
    logger.error('Error in assign task controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Unassign task from user
const unassignTaskAsync = async (req, res) => {
  try {
    const { taskId, userId } = req.params;

    // Check if IDs are invalid
    if ((taskId && (taskId === ':taskId' || taskId < 1)) || (userId && (userId === ':userId' || userId < 1))) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid task ID or user ID' }, res);
    }

    const rsData = await TaskAssignmentService.unassignTaskAsync(taskId, userId);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Task unassigned successfully');
  } catch (error) {
    logger.error('Error in unassign task controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Update task assignment
const updateAssignmentAsync = async (req, res) => {
  try {
    const { taskId, userId } = req.params;

    // Check if IDs are invalid
    if ((taskId && (taskId === ':taskId' || taskId < 1)) || (userId && (userId === ':userId' || userId < 1))) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid task ID or user ID' }, res);
    }

    const vErrors = validateInput(taskAssignmentSchema.update, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const rsData = await TaskAssignmentService.updateAssignmentAsync(taskId, userId, req.body);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Assignment updated successfully');
  } catch (error) {
    logger.error('Error in update assignment controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Get task assignments
const getTaskAssignmentsAsync = async (req, res) => {
  try {
    const { taskId } = req.params;

    // Check if ID is invalid
    if (taskId && (taskId === ':taskId' || taskId < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid task ID' }, res);
    }

    const rsData = await TaskAssignmentService.getTaskAssignmentsAsync(taskId);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in get task assignments controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Get user tasks
const getUserTasksAsync = async (req, res) => {
  try {
    const { userId } = req.params;

    // Check if ID is invalid
    if (userId && (userId === ':userId' || userId < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid user ID' }, res);
    }

    const options = {
      enableSorting: true,
      enablePagination: true,
      sortingFields: { sort: 'sortBy', order: 'sortOrder' },
      defaultPagination: { page: 0, limit: 0, maxLimit: 100 },
      schema: {
        status: { type: 'string', allowNull: true, enum: ['pending', 'in_progress', 'completed', 'blocked', 'cancelled'] },
        priority: { type: 'string', allowNull: true, enum: ['low', 'medium', 'high', 'urgent'] },
      },
    };
    const filterBuilder = new FilterEngine(req.query, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in get user tasks controller:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const rsData = await TaskAssignmentService.getUserTasksAsync(userId, buildResult.data);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in get user tasks controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

module.exports = {
  assignTaskAsync,
  unassignTaskAsync,
  updateAssignmentAsync,
  getTaskAssignmentsAsync,
  getUserTasksAsync,
};
