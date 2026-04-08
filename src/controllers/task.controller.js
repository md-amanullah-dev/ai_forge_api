const { MessageCode } = require('@/types');

const { validateInput, taskSchema } = require('@/validations');

const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('TaskController');

const { TaskService } = require('@/services');

// Get task list
const getListAsync = async (req, res) => {
  try {
    const options = {
      enableSorting: true,
      enablePagination: true,
      keyMapping: { q: 'searchKeyword' },
      sortingFields: { sort: 'sortBy', order: 'sortOrder' },
      defaultPagination: { page: 0, limit: 0, maxLimit: 100 },
      schema: {
        searchKeyword: { type: 'string', allowNull: true },
        type: { type: 'string', allowNull: true, enum: ['personal', 'team', 'project'] },
        status: { type: 'string', allowNull: true, enum: ['pending', 'in_progress', 'completed', 'blocked', 'cancelled'] },
        priority: { type: 'string', allowNull: true, enum: ['low', 'medium', 'high', 'urgent'] },
      },
    };
    const filterBuilder = new FilterEngine(req.query, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in get task list:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const rsData = await TaskService.getTasksAsync(buildResult.data);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in task list controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Get task details
const getTaskDetailsAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid task ID' }, res);
    }

    const rsData = await TaskService.getTaskDetailsAsync(ID);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in get task details controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Create new task
const addTaskAsync = async (req, res) => {
  try {
    const vErrors = validateInput(taskSchema.create, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const rsData = await TaskService.saveTaskAsync(req.body);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Task added successfully');
  } catch (error) {
    logger.error('Error in add task controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Update task
const updateTaskAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid task ID' }, res);
    }

    const vErrors = validateInput(taskSchema.update, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const rsData = await TaskService.saveTaskAsync(req.body, ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Task updated successfully');
  } catch (error) {
    logger.error('Error in update task controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Update task status
const updateTaskStatusAsync = async (req, res) => {
  try {
    const reqData = { ...req.body, ...req.params };

    const options = {
      caseSensitive: true,
      schema: {
        ID: { type: 'number', invalid: [0, ':ID'] },
        status: { type: 'string', enum: ['pending', 'in_progress', 'completed', 'blocked', 'cancelled'] },
      },
      requiredFields: ['ID', 'status'],
    };
    const filterBuilder = new FilterEngine(reqData, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in update task status controller:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const { data } = buildResult;
    const { ID, status } = data.filters;
    const rsData = await TaskService.saveTaskAsync({ status }, ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Task status updated successfully');
  } catch (error) {
    logger.error('Error in update task status controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Delete task
const deleteTaskAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid task ID' }, res);
    }

    const rsData = await TaskService.deleteTaskAsync(ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Task deleted successfully');
  } catch (error) {
    logger.error('Error in delete task controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

module.exports = {
  getListAsync,
  getTaskDetailsAsync,
  addTaskAsync,
  updateTaskAsync,
  updateTaskStatusAsync,
  deleteTaskAsync,
};
