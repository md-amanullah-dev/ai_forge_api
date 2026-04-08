const { MessageCode } = require('@/types');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('MasterService');

const TermModel = require('@/model/core/terms.model');

class MasterData extends TermModel {
  /**
   * Retrieves a list of term types based on provided filters, pagination, and sorting options.
   *
   * @param {string} [options.filters.slug] - The slug to filter term types.
   * @param {string} [options.filters.usage] - Usage type, affects selected fields.
   * @param {number|null} [options.filters.parent=null] - Parent filtering logic; 1 for root, other for children, null for all.
   * @param {string|null} [options.filters.searchKeyword=null] - Keyword for searching term text or slug.
   * @param {number} [options.pagination.page] - Page number for pagination.
   * @param {number} [options.pagination.limit] - Number of items per page.
   * @param {Array<{field: string, order: string}>} [options.sorting.fields] - Fields and order to sort by.
   *
   * @returns {Promise<Object>} Resolves with the list of term types and pagination info, or an error object.
   */
  static getListAsync = async ({ filters, pagination, sorting } = {}) => {
    const { slug, usage, parent = null, searchKeyword = null } = filters;
    const { page, limit } = pagination;

    let orderBy = 'LOWER(terms.term_text) ASC';
    if (sorting.fields?.length > 0) {
      orderBy = sorting.fields.map(({ field, order }) => `${field} ${order?.toUpperCase()}`).join(', ');
    }

    let allowFullRecords = false;
    if (page == 0 && limit == 0) allowFullRecords = true;

    // Initialize query with base conditions
    let selectedFields = `tt.ID, terms.term_text as text, terms.term_label as label, terms.slug`;
    if (usage !== 'basic') {
      selectedFields +=
        ', terms.lng as language, tt.priority, tt.status, tt.description, tt.ref_term_type_id as parentID, tt.created_at, tt.created_by, tt.updated_at, tt.updated_by, tt.is_system_default as isSystemDefault';
    }

    try {
      let query = this.select(selectedFields)
        .join('term_type as tt | terms.ID = tt.term_id')
        .where(`tt.term_type_slug = ?`)
        .orWhere(`tt.trashed_at IS NULL | tt.trashed_at = 0`);

      query.dataSet = [slug];

      // Apply search filter if keyword is provided
      if (searchKeyword) {
        query = this.applySearchFilter(query, searchKeyword, ['terms.term_text', 'terms.slug']);
      }

      // Apply parent filtering logic
      if (parent !== null) {
        if (parent === 1) {
          query = query.orWhere(`tt.ref_term_type_id IS NULL | tt.ref_term_type_id = 0`);
        } else {
          query = query.where(`tt.ref_term_type_id > 0`);
        }
      }

      // Apply grouping and ordering if specified
      query = this.orderBy(orderBy).groupBy(`tt.ID`);

      // Execute the query with or without pagination
      const response = allowFullRecords ? await query.get() : await query.paginate(page, limit);

      // Handle potential SQL errors
      if (response.error || (response.payload && response.payload.error)) {
        logger.error('Error in getListAsync:', response);
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: response.error?.sqlMessage || response.payload?.error?.sqlMessage || 'Something went wrong',
        };
      }
      // Handle no results case
      const dataList = allowFullRecords ? response : response.payload;
      if (!dataList?.length) return { error: MessageCode.NO_DATA, message: 'No data found' };

      // For full records, return clean array structure
      if (allowFullRecords) {
        return {
          payload: Array.isArray(dataList) ? dataList : Object.values(dataList),
        };
      }

      return { data: dataList, paginationInfo: response.paginationInfo };
    } catch (error) {
      logger.error('Error in getListAsync:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  };
}

module.exports = MasterData;
