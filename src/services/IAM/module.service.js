const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('ModuleService');

const { ModuleModel } = require('@/model/module.model');

class ModuleService extends ModuleModel {
  /**
   * Retrieves a list of modules based on the provided filters.
   * @param {Object} filters - Filter object with properties: slug, usage, parent, searchKeyword
   * @param {Object} pagination - Pagination object with properties: page, limit
   * @param {Object} sorting - Sorting object with properties: fields, order
   * @returns {Promise<Object>} - Response with modules list and pagination info
   */
  static async getModulesAsync({ filters, pagination, sorting } = {}) {
    const { slug, usage, parent = null, searchKeyword = null } = filters;
    const { page, limit } = pagination;

    try {
      let allowFullRecords = false;
      if (page == 0 && limit == 0) allowFullRecords = true;

      let orderBy = 'created_at DESC';
      if (sorting.fields?.length > 0) {
        orderBy = sorting.fields.map(({ field, order }) => `${field} ${order?.toUpperCase()}`).join(', ');
      }

      // Initialize query with base conditions
      let query = this.select(`*`).orderBy(orderBy);

      // Apply parent filtering logic
      if (parent !== null) {
        if (parent === 1) {
          query = query.orWhere(`parent_id IS NULL | parent_id = 0`);
        } else {
          query = query.where(`parent_id > 0`);
        }
      }

      if (searchKeyword) query = this.applySearchFilter(query, searchKeyword, ['name']);

      // Execute the query with or without pagination
      const result = allowFullRecords ? await query.get() : await query.paginate(page, limit);

      // Handle potential SQL errors
      if (result.error || (result.payload && result.payload.error)) {
        logger.error('Error in getModules:', result);
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || result.payload?.error?.sqlMessage || 'Something went wrong',
        };
      }
      // Handle no results case
      const dataList = allowFullRecords ? result : result.payload;
      if (!dataList?.length) return { error: MessageCode.NO_DATA, message: 'No data found' };

      // For full records, return clean array structure
      if (allowFullRecords) {
        return {
          payload: Array.isArray(dataList) ? dataList : Object.values(dataList),
        };
      }

      return { data: dataList, paginationInfo: result.paginationInfo };
    } catch (error) {
      logger.error('Error in getModules:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }
}

module.exports = ModuleService;
