const { MessageCode } = require('@/types');

const FilterEngine = require('@/utils/filterEngine.util');
const { response } = require('@/utils/response.util');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('ModuleController');

const { ModuleService, RoleService } = require('@/services');

// Get modules list with filters, pagination, sorting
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
        children: { type: 'boolean', allowNull: true },
        searchKeyword: { type: 'string', allowNull: true },
        parent: { type: 'number', allowNull: true, enum: [0, 1] },
      },
    };
    const filterBuilder = new FilterEngine(req.query, options);
    const buildResult = filterBuilder.safeBuild();
    if (!buildResult.success) {
      logger.warn('Validation errors in get modules list:', buildResult.errors);
      return response({ error: MessageCode.VALIDATION_ERROR, message: buildResult.errors?.join(', ') }, res);
    }

    const rsData = await ModuleService.getModulesAsync(buildResult.data);
    if (rsData.error) return response(rsData, res);

    const { children } = buildResult.data.filters;
    if (children === true) {
      const formatModules = (modules) => {
        let moduleMap = {};
        let rootModules = [];

        modules.forEach((module) => {
          moduleMap[module.ID] = { ...module, children: [] };
        });

        modules.forEach((module) => {
          if (module.parent_id !== null && moduleMap[module.parent_id]) {
            moduleMap[module.parent_id].children.push(moduleMap[module.ID]);
          } else {
            rootModules.push(moduleMap[module.ID]);
          }
        });

        return rootModules;
      };
      const modules = formatModules(rsData.payload || rsData.data || []);
      return response(modules, res);
    }

    return response(rsData, res);
  } catch (error) {
    logger.error('Error in modules list controller:', error);
    return response({ error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Something went wrong' }, res);
  }
};

module.exports = {
  getListAsync,
};
