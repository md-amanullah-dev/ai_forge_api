const { MessageCode } = require('@/types');

const { validateInput, accessSchema } = require('@/validations');

const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('AccessController');

const { AccessService } = require('@/services');

// Get users list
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
      },
    };
    const filterBuilder = new FilterEngine(req.query, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in get users list:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const data = await AccessService.getUsersAsync(buildResult.data);

    return response(data, res);
  } catch (error) {
    logger.error('Error in users list controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Get user details
const getUserDetailsAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid user ID' }, res);
    }

    const rsData = await AccessService.getUserDetailsAsync(ID);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in get user details controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Add new user
const addUserAsync = async (req, res) => {
  try {
    const vErrors = validateInput(accessSchema.create, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const rsData = await AccessService.saveUserAsync(req.body);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'User added successfully');
  } catch (error) {
    logger.error('Error in add user controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Update user
const updateUserAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid user ID' }, res);
    }

    const vErrors = validateInput(accessSchema.update, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const rsData = await AccessService.saveUserAsync(req.body, ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'User updated successfully');
  } catch (error) {
    logger.error('Error in update user controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Update user status
const updateUserStatusAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid user ID' }, res);
    }

    const vErrors = validateInput(accessSchema.status, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const { is_active } = req.body;
    const rsData = await AccessService.updateUserStatusAsync(ID, is_active);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'User status updated successfully');
  } catch (error) {
    logger.error('Error in update user status controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Delete user
const deleteUserAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid user ID' }, res);
    }

    const rsData = await AccessService.deleteUserAsync(ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'User deleted successfully');
  } catch (error) {
    logger.error('Error in delete user controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

module.exports = {
  getListAsync,
  getUserDetailsAsync,
  addUserAsync,
  updateUserAsync,
  updateUserStatusAsync,
  deleteUserAsync,
};
