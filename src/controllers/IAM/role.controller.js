const { MessageCode } = require('@/types');

const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('RoleController');

const { RoleService } = require('@/services');

// Get roles list with filters, pagination, sorting
const getListAsync = async (req, res) => {
  try {
    const options = {
      enableSorting: true,
      enablePagination: true,
      keyMapping: { q: 'searchKeyword' },
      sortingFields: { sort: 'sortBy', order: 'sortOrder' },
      defaultPagination: { page: 0, limit: 0, maxLimit: 100 },
      defaultValues: { parent: null },
      schema: {
        searchKeyword: { type: 'string', allowNull: true },
        parent: { type: 'number', allowNull: true, enum: [0, 1] },
      },
    };
    const filterBuilder = new FilterEngine(req.query, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in get roles list:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const data = await RoleService.getRolesAsync(buildResult.data);

    return response(data, res);
  } catch (error) {
    logger.error('Error in roles list controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Get role details by ID
const getRoleDetailsAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid role ID' }, res);
    }

    const rsData = await RoleService.getRoleDetailsAsync(ID);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in get role details controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Add new role
const addRoleAsync = async (req, res) => {
  try {
    const options = {
      caseSensitive: true,
      schema: {
        name: { type: 'string', invalid: [''] },
        description: { type: 'string', allowNull: true },
        parent: { type: 'number', allowNull: true, invalid: [0] },
        is_system_role: { type: 'number', allowNull: true, enum: [0, 1] },
      },
      requiredFields: ['name'],
    };
    const filterBuilder = new FilterEngine(req.body, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in add role controller:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const { data } = buildResult;
    const rsData = await RoleService.saveRoleDetailsAsync(data.filters);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Role added successfully');
  } catch (error) {
    logger.error('Error in add role controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Update role
const updateRoleAsync = async (req, res) => {
  try {
    const reqData = { ...req.body, ...req.params };

    const options = {
      caseSensitive: true,
      schema: {
        ID: { type: 'number', invalid: [0, ':ID'] },
        name: { type: 'string', invalid: [''] },
        description: { type: 'string', allowNull: true },
        parent: { type: 'number', allowNull: true, invalid: [0] },
        is_system_role: { type: 'number', allowNull: true, enum: [0, 1] },
      },
      requiredFields: ['name'],
    };
    const filterBuilder = new FilterEngine(reqData, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in update role controller:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const { data } = buildResult;
    const { ID, ...rest } = data.filters;
    const rsData = await RoleService.saveRoleDetailsAsync(rest, ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Role updated successfully');
  } catch (error) {
    logger.error('Error in update role controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Delete role
const deleteRoleAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid role ID' }, res);
    }

    const rsData = await RoleService.deleteRoleAsync(ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Role deleted successfully');
  } catch (error) {
    logger.error('Error in delete role controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Role module mapping
const roleModuleMappingAsync = async (req, res) => {
  try {
    const options = {
      schema: {
        role: { type: 'number', invalid: [0] },
        modules: { type: 'array' },
      },
      requiredFields: ['role', 'modules'],
      customValidators: {
        modules: (value) => {
          if (!Array.isArray(value)) return 'modules must be an array';
          for (const item of value) {
            if (typeof item !== 'number' || !Number.isInteger(item)) return 'Each module must be an integer';
            if (item < 1) return 'Each module must be greater than 0';
          }
          return true;
        },
      },
    };
    const filterBuilder = new FilterEngine(req.body, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in role module mapping controller:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const { role, modules } = buildResult.data.filters;
    const rsData = await RoleService.roleModuleMappingAsync(role, modules);

    return response(rsData, res, 'Role module mapping completed');
  } catch (error) {
    logger.error('Error in role module mapping controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Get role modules by role IDs
const getRoleModulesAsync = async (req, res) => {
  try {
    const { roleIds } = req.query;
    if (!roleIds || !Array.isArray(roleIds) || roleIds.length === 0) {
      return response({ error: 'BAD_REQUEST' }, res, 'Role IDs are required and should be an array');
    }

    const rsData = await RoleService.getModulesByRoleIdAsync(roleIds);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in get role modules controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

module.exports = {
  getListAsync,
  getRoleDetailsAsync,
  addRoleAsync,
  updateRoleAsync,
  deleteRoleAsync,
  roleModuleMappingAsync,
  getRoleModulesAsync,
};
