const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('RoleService');

const { RolesModel, RoleModuleModel, UserRolesModel } = require('@/model/role.model');

class RoleService extends RolesModel {
  /**
   * Retrieves a list of roles based on the provided filters.
   * @param {Object} filters - Filter object with properties: slug, parent, searchKeyword
   * @param {Object} pagination - Pagination object with properties: page, limit
   * @param {Object} sorting - Sorting object with properties: fields, order
   * @returns {Promise<Object>} - Response with roles list and pagination info
   */
  static async getRolesAsync({ filters = {}, pagination = {}, sorting = {} } = {}) {
    const { slug, parent = null, searchKeyword } = filters;
    const { page, limit } = pagination;

    try {
      let allowFullRecords = false;
      if (page == 0 && limit == 0) allowFullRecords = true;

      let orderBy = 'created_at DESC';
      if (sorting.fields?.length > 0) {
        orderBy = sorting.fields.map(({ field, order }) => `${field} ${order?.toUpperCase()}`).join(', ');
      }

      // Initialize query with base conditions
      let query = this.select(`*`)
        .orWhere(`trashed_at = 0 | trashed_at IS NULL`)
        .where(`LOWER(name) NOT IN ('super','admin','super admin')`)
        .orderBy(orderBy);

      // Apply filtering logic
      if (typeof slug === 'string' && slug.trim() !== '') {
        query = query.where(`slug = ?`);
        query.dataSet = [slug];
      }

      if (parent !== null) {
        if (parent === 1) {
          query = query.orWhere(`parent IS NULL | parent = 0`);
        } else {
          query = query.where(`parent > 0`);
        }
      }

      if (searchKeyword) query = this.applySearchFilter(query, searchKeyword, ['name']);

      // Execute the query with or without pagination
      const result = allowFullRecords ? await query.get() : await query.paginate(page, limit);

      // Handle potential SQL errors
      if (result.error || (result.payload && result.payload.error)) {
        logger.error('Error in getRoles:', result);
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
      logger.error('Error in getRoles:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Retrieves role details by role ID.
   * @param {number} ID - Role ID.
   * @returns {Promise<Object>} Resolves with role details or an error object.
   */
  static async getRoleDetailsAsync(ID = null) {
    try {
      let query = this.select(`*`)
        .orWhere(`trashed_at = 0 | trashed_at IS NULL`)
        .where(`LOWER(name) NOT IN ('super','admin','super admin')`)
        .where(`ID = ?`);
      query.dataSet = [ID];

      const result = await query.find();
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while getting role details',
        };
      }
      if (!result.ID) return { error: MessageCode.NO_DATA, message: 'Role not found' };

      return result;
    } catch (error) {
      logger.error('Error in getRoleDetails:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Saves a new role or updates an existing role.
   * @param {Object} data - Role details to save (name, description, parent, is_system_role)
   * @param {number|string} ID - Optional role ID to update an existing role
   * @returns {Promise<Object>} Resolves with saved role details or an error object if something goes wrong
   * @throws {Object} If role name is reserved (super, admin, super admin) or if there is an SQL error
   */
  static async saveRoleDetailsAsync(data, ID = null) {
    try {
      const roleName = data.name?.trim()?.toLowerCase();
      if (['super', 'admin', 'super admin'].includes(roleName)) {
        return {
          error: MessageCode.VALIDATION_ERROR,
          message: `Role '${roleName}' is reserved and cannot be created.`,
        };
      }

      const roleSlug = GeneralHelper.slugify(roleName);
      data.slug = roleSlug;

      let result;
      if (ID > 0) {
        result = await this.where(`ID = ${ID}`).update(data);
      } else {
        result = await this.create(data);
      }

      if (result.error) {
        if (['DUPLICATE_ERROR', 'VALIDATION_ERROR'].includes(result.error)) return result;
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while saving role details',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in save role details:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Deletes a role by its ID.
   * @param {number|string} ID - Role ID to delete. If not provided, it will return an error.
   * @returns {Promise<Object>} Resolves with the deleted role details or an error object if something goes wrong.
   * @throws {Object} If role ID is not provided, or if the role is a system role, or if there is an SQL error.
   */
  static async deleteRoleAsync(ID = null) {
    try {
      const result = await this.where(`LOWER(name) NOT IN ('super','admin','super admin')`)
        .orWhere(`trashed_at = 0 | trashed_at IS NULL`)
        .where(`is_system_role = 0`)
        .where(`ID = ${ID}`)
        .trash();

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while deleting role',
        };
      }
      if (result.affectedRows === 0) {
        return {
          error: MessageCode.NO_DATA,
          message: 'Role not found or attempted to delete a system role',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in delete role:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Retrieves a list of modules assigned to the provided roles.
   * @param {number[]} roleIds - Array of role IDs to retrieve modules for.
   * @returns {Promise<Object[]>} Resolves with an array of objects containing the role ID and an array of module objects.
   * @throws {Object} If there is an SQL error or if no data is found.
   */
  static async getModulesByRoleIdAsync(roleIds) {
    try {
      const query = RoleModuleModel.select(
        `role_module.role_id, CONCAT('[', GROUP_CONCAT( JSON_OBJECT('ID', m.ID, 'name', m.name) SEPARATOR ','), ']') AS modules`
      )
        .join('modules as m | (role_module.module_id = m.ID)')
        .where(`role_module.role_id IN (${roleIds.join(',')})`)
        .groupBy('role_module.role_id');

      let result = await query.get();
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while getting role modules',
        };
      }
      if (!result?.length) return { error: MessageCode.NO_DATA, message: 'No data found' };

      if (Array.isArray(result)) {
        result = result.map((row) => ({ ...row, modules: JSON.parse(row.modules) }));
      }

      return result;
    } catch (error) {
      logger.error('Error in getModulesByRoleId:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Maps the provided role ID with the provided module IDs.
   * If a module ID is already mapped to the role, it will be deleted and re-mapped.
   * @param {number} roleId - Role ID to map modules to.
   * @param {number[]|number} moduleIds - Array of module IDs to map to the role or a single module ID.
   * @returns {Promise<Object>} Resolves with an object containing an array of errors for each module ID that failed to map.
   * @throws {Object} If there is an SQL error or if something went wrong.
   */
  static async roleModuleMappingAsync(roleId, moduleIds = []) {
    try {
      moduleIds = Array.isArray(moduleIds) ? moduleIds : [moduleIds];

      const errors = [];
      for (const modId of moduleIds) {
        await RoleModuleModel.where(`role_id = ${roleId}`).where(`module_id = ${modId}`).delete();
        const mapping = await RoleModuleModel.create({ role_id: roleId, module_id: modId });

        if (mapping.error) {
          errors.push(`Module ID ${modId}: ${mapping.error?.sqlMessage || 'Error while mapping module'}`);
        }
      }

      return { errors };
    } catch (error) {
      logger.error('Error in roleModuleMapping:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Assigns the default role to the provided user ID.
   * @param {number} userID - User ID to assign the default role to.
   * @returns {Promise<Object>} Resolves with an object containing a success message or an error object if something goes wrong.
   * @throws {Object} If there is an SQL error or if something went wrong.
   */
  static async assignDefaultRoleAsync(userID) {
    try {
      // get user role
      const result = await this.getRolesAsync({ filters: { slug: 'user' } });
      if (result.error) return result;

      const role = result.data?.[0];
      if (!role) return { error: MessageCode.NO_DATA, message: 'Role not found' };

      // get modules by role id
      const modResp = await this.getModulesByRoleIdAsync([role.ID]);
      if (modResp.error) return modResp;

      // map modules to user
      const modules = modResp?.[0]?.modules || [];
      let priority = 0;
      for (const module of modules) {
        // check if user role already exists
        let chkQuery = await UserRolesModel.where(`user_id = ?`).where(`role_id = ?`).where(`module_id = ?`);
        chkQuery.dataSet = [userID, role.ID, module.ID];
        const userRole = await chkQuery.find();
        if (userRole && userRole?.user_id) continue;

        const perPayload = {
          user_id: userID,
          role_id: role.ID,
          module_id: module.ID,
          a_view: true,
          priority: priority++,
          created_by: 1,
        };
        await UserRolesModel.create(perPayload);
      }

      return { success: true };
    } catch (error) {
      logger.error('Error in assignDefaultRole:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }
}

module.exports = RoleService;
