const { MessageCode } = require('@/types');

const { validateInput } = require('@/validations');

const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('MasterController');

const { MasterService } = require('@/services');

// Retrieves a list of master data based on the provided filters.
const getMasterListAsync = async (req, res) => {
  try {
    const requestData = { ...req.query, ...req.params };

    // Constructs a filters object based on the provided request parameters.
    const options = {
      enablePagination: true,
      enableSorting: true,
      keyMapping: { q: 'searchKeyword' },
      sortingFields: { sort: 'sortBy', order: 'sortOrder' },
      defaultPagination: { page: 0, limit: 0, maxLimit: 100 },
      defaultValues: { parent: null, usage: 'basic' },
      schema: {
        slug: { type: 'string', invalid: [':slug', ''] },
        searchKeyword: { type: 'string', allowNull: true },
        usage: { type: 'string', enum: ['basic', 'advanced'] },
        parent: { type: 'number', allowNull: true, enum: [0, 1] },
      },
    };
    const filterEngine = new FilterEngine(requestData, options);
    const filters = filterEngine.safeBuild();
    if (!filters.success) {
      logger.warn('Validation errors in getMasterListAsync:', filters.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: filters.errors?.join(', ') }, res);
    }

    const data = await MasterService.getListAsync(filters.data);

    return response(data, res);
  } catch (error) {
    logger.error('Error in getMasterListAsync:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Failed to retrieve master data' }, res);
  }
};

module.exports = { getMasterListAsync };
