const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');

const logger = createModuleLogger('AccessService');
const { ModuleModel } = require('@/model/module.model');
const { UserRolesModel } = require('@/model/role.model');
const { UserModel } = require('@/model/user.model');

class AccessService {
  /**
   * Checks if a user has access to a specific module and a specific permission.
   * @param {number} userId - The ID of the user.
   * @param {string} moduleSlug - The slug of the module.
   * @param {string} permission - The permission to check (e.g., 'a_view', 'a_add', 'a_edit', 'a_delete', 'a_full').
   * @returns {Promise<Object>} - Resolves with an object indicating success or failure.
   */
  static async checkUserPermissionAsync(userId, moduleSlug, permission) {
    try {
      // Find the module by slug
      let moduleQuery = ModuleModel.select('ID').where(`slug = ?`);
      moduleQuery.dataSet = [moduleSlug];
      const module = await moduleQuery.find();

      if (module.error) {
        logger.error('Error finding module by slug:', module.error);
        return { error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Internal Server Error' };
      }

      if (!module.ID) {
        return { error: MessageCode.NO_DATA, message: 'Module not found' };
      }

      // Check if user has access to this module and the specific permission
      // We check all roles assigned to the user for this module
      let userPermissionQuery = UserRolesModel.select(`SUM(${permission}) as has_permission, SUM(a_full) as has_full_access`)
        .where(`user_id = ?`)
        .where(`module_id = ?`);
      userPermissionQuery.dataSet = [userId, module.ID];
      const userPermission = await userPermissionQuery.find();

      if (userPermission.error) {
        logger.error('Error checking user permission:', userPermission.error);
        return { error: MessageCode.INTERNAL_SERVER_ERROR, message: 'Internal Server Error' };
      }

      const hasAccess = userPermission.has_permission > 0 || userPermission.has_full_access > 0;

      return { success: !!hasAccess };
    } catch (error) {
      logger.error('Error in checkUserPermissionAsync:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Retrieves a list of users based on the provided filters.
   * @param {Object} filters - Filter object with properties: searchKeyword
   * @param {Object} pagination - Pagination object with properties: page, limit
   * @param {Object} sorting - Sorting object with properties: fields, order
   * @returns {Promise<Object>} - Response with users list and pagination info
   */
  static async getUsersAsync({ filters = {}, pagination = {}, sorting = {} } = {}) {
    const { searchKeyword } = filters;
    const { page, limit } = pagination;

    try {
      let allowFullRecords = false;
      if (page == 0 && limit == 0) allowFullRecords = true;

      let orderBy = 'created_at DESC';
      if (sorting.fields?.length > 0) {
        orderBy = sorting.fields.map(({ field, order }) => `${field} ${order?.toUpperCase()}`).join(', ');
      }

      let query = UserModel.select(
        `ID, uuid, username, email, first_name, last_name, phone, is_active, is_verified, created_at, updated_at`
      )
        .orWhere(`trashed_at = 0 | trashed_at IS NULL`)
        .orderBy(orderBy);

      if (searchKeyword) {
        query = UserModel.applySearchFilter(query, searchKeyword, ['username', 'email', 'first_name', 'last_name']);
      }

      const result = allowFullRecords ? await query.get() : await query.paginate(page, limit);

      if (result.error || (result.payload && result.payload.error)) {
        logger.error('Error in getUsers:', result);
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || result.payload?.error?.sqlMessage || 'Something went wrong',
        };
      }

      const dataList = allowFullRecords ? result : result.payload;
      if (!dataList?.length) return { error: MessageCode.NO_DATA, message: 'No data found' };

      if (allowFullRecords) {
        return {
          payload: Array.isArray(dataList) ? dataList : Object.values(dataList),
        };
      }

      return { data: dataList, paginationInfo: result.paginationInfo };
    } catch (error) {
      logger.error('Error in getUsers:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Retrieves user details including their roles and permissions.
   * @param {number} ID - User ID.
   * @returns {Promise<Object>} Resolves with user details or an error object.
   */
  static async getUserDetailsAsync(ID = null) {
    try {
      let query = UserModel.select(
        `ID, uuid, username, email, first_name, last_name, phone, avatar_url, is_active, is_verified, created_at, updated_at`
      )
        .orWhere(`trashed_at = 0 | trashed_at IS NULL`)
        .where(`ID = ?`);
      query.dataSet = [ID];

      const user = await query.find();
      if (user.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: user.error?.sqlMessage || 'Error while getting user details',
        };
      }
      if (!user.ID) return { error: MessageCode.NO_DATA, message: 'User not found' };

      // Get user roles and permissions
      const permsQuery = UserRolesModel.select(
        `user_roles.role_id, r.name as role_name, r.slug as role_slug, user_roles.module_id, m.name as module_name, m.slug as module_slug, user_roles.a_view, user_roles.a_add, user_roles.a_edit, user_roles.a_delete, user_roles.a_full`
      )
        .join(`roles as r | (user_roles.role_id = r.ID)`)
        .join(`modules as m | (user_roles.module_id = m.ID)`)
        .where(`user_roles.user_id = ?`);
      permsQuery.dataSet = [ID];

      const permissions = await permsQuery.get();

      // Group permissions by role_id
      const groupedPermissions = [];
      if (Array.isArray(permissions)) {
        const rolesMap = new Map();

        for (const perm of permissions) {
          if (!rolesMap.has(perm.role_id)) {
            rolesMap.set(perm.role_id, {
              role_id: perm.role_id,
              role_name: perm.role_name,
              role_slug: perm.role_slug,
              modules: [],
            });
            groupedPermissions.push(rolesMap.get(perm.role_id));
          }

          rolesMap.get(perm.role_id).modules.push({
            module_id: perm.module_id,
            module_name: perm.module_name,
            module_slug: perm.module_slug,
            a_view: perm.a_view,
            a_add: perm.a_add,
            a_edit: perm.a_edit,
            a_delete: perm.a_delete,
            a_full: perm.a_full,
          });
        }
      }

      user.permissions = groupedPermissions;

      return user;
    } catch (error) {
      logger.error('Error in getUserDetails:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Saves or updates a user and their permissions.
   * @param {Object} data - User data and permissions.
   * @param {number} [ID=null] - User ID for update.
   * @returns {Promise<Object>} - Result of the save operation.
   */
  static async saveUserAsync(data, ID = null) {
    try {
      const { permissions, password, ...userData } = data;

      if (password) {
        userData.password_hash = GeneralHelper.hashPassword(password);
      }

      let userResult;
      if (ID) {
        userResult = await UserModel.where(`ID = ${ID}`).update(userData);
      } else {
        userData.uuid = GeneralHelper.generateUUID();
        userResult = await UserModel.create(userData);
      }

      if (userResult.error) {
        if (['DUPLICATE_ERROR', 'VALIDATION_ERROR'].includes(userResult.error)) return userResult;
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: userResult.error?.sqlMessage || 'Error while saving user',
        };
      }

      const userID = ID || userResult.ID;

      // Update permissions if provided
      if (Array.isArray(permissions)) {
        // Simple approach: delete existing and insert new
        await UserRolesModel.where(`user_id = ${userID}`).delete();

        for (const item of permissions) {
          // Check if item is a group (has modules) or a flat permission object
          if (Array.isArray(item.modules)) {
            // Grouped format
            for (const mod of item.modules) {
              const permPayload = {
                user_id: userID,
                role_id: item.role_id,
                module_id: mod.module_id,
                a_view: !!mod.a_view,
                a_add: !!mod.a_add,
                a_edit: !!mod.a_edit,
                a_delete: !!mod.a_delete,
                a_full: !!mod.a_full,
              };
              await UserRolesModel.create(permPayload);
            }
          } else {
            // Flat format
            const permPayload = {
              user_id: userID,
              role_id: item.role_id,
              module_id: item.module_id,
              a_view: !!item.a_view,
              a_add: !!item.a_add,
              a_edit: !!item.a_edit,
              a_delete: !!item.a_delete,
              a_full: !!item.a_full,
            };
            await UserRolesModel.create(permPayload);
          }
        }
      }

      return userResult;
    } catch (error) {
      logger.error('Error in saveUser:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Updates user status.
   * @param {number} ID - User ID.
   * @param {boolean} is_active - Status to set.
   * @returns {Promise<Object>} - Result of the update operation.
   */
  static async updateUserStatusAsync(ID, is_active) {
    try {
      const result = await UserModel.where(`ID = ${ID}`).update({ is_active });
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while updating user status',
        };
      }
      return result;
    } catch (error) {
      logger.error('Error in updateUserStatus:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Soft deletes a user.
   * @param {number} ID - User ID.
   * @returns {Promise<Object>} - Result of the delete operation.
   */
  static async deleteUserAsync(ID) {
    try {
      const result = await UserModel.where(`ID = ${ID}`).trash();
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while deleting user',
        };
      }
      return result;
    } catch (error) {
      logger.error('Error in deleteUser:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }
}

module.exports = AccessService;
