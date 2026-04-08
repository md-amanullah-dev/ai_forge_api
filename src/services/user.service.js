const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('UserService');

const { UserRolesModel, RolesModel } = require('@/model/role.model');
const { UserModel } = require('@/model/user.model');

class UserService extends UserModel {
  /**
   * Retrieves a user profile including roles.
   * @param {number} userID - User ID.
   * @returns {Promise<Object>} Resolves with user details and roles or an error object.
   */
  static async getUserProfileAsync(userID) {
    try {
      const user = await this.getUserByIdentifierAsync({ ID: userID });
      if (user.error) return user;

      const roles = await this.getUserRolesAsync(userID);
      if (roles.error) return roles;

      // Remove sensitive data
      const { password_hash, login_attempts, locked_until, ...safeUserData } = user;

      return {
        ...safeUserData,
        roles,
      };
    } catch (error) {
      logger.error('Error in getUserProfileAsync:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Gets user details by ID, email, or username.
   * @param {number} params.ID - User ID.
   * @param {string} params.email - User email address.
   * @param {string} params.username - Username.
   * @returns {Promise<Object>} Resolves with user details or an error object.
   */
  static async getUserByIdentifierAsync(params = {}) {
    try {
      const { ID, email, username } = params;

      let query = UserModel.select(
        `ID, uuid, username, email, password_hash, first_name, last_name, phone, avatar_url, is_active, is_verified, email_verified_at, last_login_at, login_attempts, locked_until, created_at, updated_at`
      ).orWhere(`trashed_at IS NULL | trashed_at = 0`);

      query.dataSet = [];
      if (typeof ID === 'number' && ID > 0) {
        query = query.where(`ID = ?`);
        query.dataSet.push(ID);
      }
      if (typeof email === 'string' && email.trim() !== '') {
        query = query.where(`LOWER(email) = LOWER(?)`);
        query.dataSet.push(email);
      }
      if (typeof username === 'string' && username.trim() !== '') {
        query = query.orWhere(`LOWER(username) = LOWER(?) | LOWER(email) = LOWER(?)`);
        query.dataSet.push(username, username);
      }

      const result = await query.find();
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while getting user details',
        };
      }
      if (!result.ID) return { error: MessageCode.NO_DATA, message: 'User not found' };

      return result;
    } catch (error) {
      logger.error('Error in getUserByIdentifierAsync:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Checks if a user exists by ID, email, or username.
   * @param {number} params.ID - User ID.
   * @param {string} params.email - User email address.
   * @param {string} params.username - Username.
   * @returns {Promise<boolean | Object>} Resolves with true if user exists, false if not, or an error object if something goes wrong
   */
  static async checkUserExistsAsync(params = {}) {
    try {
      const result = await this.getUserByIdentifierAsync(params);
      if (result.error) {
        if (result.error === MessageCode.NO_DATA) return false;
        return result;
      }

      return result;
    } catch (error) {
      logger.error('Error in checkUserExistsAsync:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Saves a new user or updates an existing user.
   * @param {Object} data - User details to save (email, full_name, insta_handle, season_id, phone, password)
   * @param {number|string} userID - Optional user ID to update an existing user
   * @returns {Promise<Object>} Resolves with saved user details or an error object if something goes wrong
   */
  static async saveUserAsync(data, userID = null) {
    try {
      if (!data) return;

      let user = null;

      if (typeof data.password === 'string' && data.password.trim() !== '') {
        // Hash password
        const passwordHash = GeneralHelper.hashPassword(data.password);
        data.password_hash = passwordHash;
        delete data.password;
      }

      if (!userID) {
        // Create new user if not exists
        const uuid = GeneralHelper.generateUUID();
        user = await UserModel.create({ ...data, uuid });
      } else {
        // Update existing user
        user = await UserModel.where(`ID = ${userID}`).update(data);
      }

      // Check if there is any error
      if (user.error) {
        if (['DUPLICATE_ERROR', 'VALIDATION_ERROR'].includes(user.error)) return user;
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: user.error?.sqlMessage || 'Error while saving user details',
        };
      }

      return user;
    } catch (error) {
      logger.error('Error in saveUserAsync:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Retrieves a list of roles assigned to the provided user ID.
   * @param {number} userID - User ID to retrieve roles for.
   * @returns {Promise<Object[]>} Resolves with an array of objects containing role ID, slug, and name or an error object if something goes wrong.
   */
  static async getUserRolesAsync(userID) {
    try {
      const roleQuery = UserRolesModel.select('GROUP_CONCAT(DISTINCT role_id) as roleIds').where(`user_id = ?`);
      roleQuery.dataSet = [userID];
      const usrRoles = await roleQuery.get();

      if (usrRoles.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: usrRoles.error?.sqlMessage || 'Error while getting user roles',
        };
      }
      if (!usrRoles?.length || !usrRoles[0].roleIds) return [];

      const rolesQuery = RolesModel.select('ID, name, slug').where(`FIND_IN_SET(ID, ?) > 0`).orderBy('ID');
      rolesQuery.dataSet = [usrRoles[0].roleIds];

      const roles = await rolesQuery.get();
      if (roles.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: roles.error?.sqlMessage || 'Error while getting role details',
        };
      }

      return roles;
    } catch (error) {
      logger.error('Error in getUserRoles:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }
}

module.exports = UserService;
