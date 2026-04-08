const { MessageCode } = require('@/types');

const { validateInput, teamSchema, teamMemberSchema } = require('@/validations');

const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('TeamController');

const { TeamService } = require('@/services');

// Get teams list with filters, pagination, sorting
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
        is_active: { type: 'boolean', allowNull: true, enum: [0, 1, true, false] },
      },
    };
    const filterBuilder = new FilterEngine(req.query, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in get teams list:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const data = await TeamService.getTeamsAsync(buildResult.data);

    return response(data, res);
  } catch (error) {
    logger.error('Error in teams list controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Get team details by ID
const getTeamDetailsAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid team ID' }, res);
    }

    const rsData = await TeamService.getTeamDetailsAsync(ID);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in get team details controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Add new team
const addTeamAsync = async (req, res) => {
  try {
    const vErrors = validateInput(teamSchema.create, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const rsData = await TeamService.saveTeamDetailsAsync(req.body);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Team added successfully');
  } catch (error) {
    logger.error('Error in add team controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Update team
const updateTeamAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid team ID' }, res);
    }

    const vErrors = validateInput(teamSchema.update, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const rsData = await TeamService.saveTeamDetailsAsync(req.body, ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Team updated successfully');
  } catch (error) {
    logger.error('Error in update team controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Delete team
const deleteTeamAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid team ID' }, res);
    }

    const rsData = await TeamService.deleteTeamAsync(ID);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Team deleted successfully');
  } catch (error) {
    logger.error('Error in delete team controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Add team member
const addTeamMemberAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid team ID' }, res);
    }

    const vErrors = validateInput(teamMemberSchema.create, req.body);
    if (vErrors) {
      return response({ error: MessageCode.VALIDATION_ERROR, message: vErrors?.join(', ') }, res);
    }

    const rsData = await TeamService.addTeamMemberAsync(ID, req.body);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Team member added successfully');
  } catch (error) {
    logger.error('Error in add team member controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Remove team member
const removeTeamMemberAsync = async (req, res) => {
  try {
    const { ID, userId } = req.params;

    // Check if IDs are invalid
    if ((ID && (ID === ':ID' || ID < 1)) || (userId && (userId === ':userId' || userId < 1))) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid team ID or user ID' }, res);
    }

    const rsData = await TeamService.removeTeamMemberAsync(ID, userId);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Team member removed successfully');
  } catch (error) {
    logger.error('Error in remove team member controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Update team member role
const updateTeamMemberRoleAsync = async (req, res) => {
  try {
    const reqData = { ...req.body, ...req.params };

    const options = {
      caseSensitive: true,
      schema: {
        ID: { type: 'number', invalid: [0, ':ID'] },
        userId: { type: 'number', invalid: [0, ':userId'] },
        role_in_team: { type: 'string', enum: ['member', 'lead', 'deputy'] },
        is_active: { type: 'boolean', allowNull: true },
      },
      requiredFields: ['ID', 'userId'],
    };
    const filterBuilder = new FilterEngine(reqData, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in update team member role controller:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const { data } = buildResult;
    const { ID, userId, ...updateData } = data.filters;
    const rsData = await TeamService.updateTeamMemberRoleAsync(ID, userId, updateData);
    if (rsData.error) return response(rsData, res);

    return response(rsData, res, 'Team member role updated successfully');
  } catch (error) {
    logger.error('Error in update team member role controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

// Get team members
const getTeamMembersAsync = async (req, res) => {
  try {
    const { ID } = req.params;

    // Check if ID is invalid
    if (ID && (ID === ':ID' || ID < 1)) {
      return response({ error: MessageCode.BAD_REQUEST, message: 'Invalid team ID' }, res);
    }

    const rsData = await TeamService.getTeamMembersAsync(ID);

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in get team members controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

module.exports = {
  getListAsync,
  getTeamDetailsAsync,
  addTeamAsync,
  updateTeamAsync,
  deleteTeamAsync,
  addTeamMemberAsync,
  removeTeamMemberAsync,
  updateTeamMemberRoleAsync,
  getTeamMembersAsync,
};
