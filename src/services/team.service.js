const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('TeamService');

const { TeamModel, TeamMembersModel } = require('@/model/team.model');
const { UserModel } = require('@/model/user.model');

class TeamService extends TeamModel {
  /**
   * Retrieves a list of teams based on the provided filters.
   * @param {Object} filters - Filter object with properties: searchKeyword, is_active
   * @param {Object} pagination - Pagination object with properties: page, limit
   * @param {Object} sorting - Sorting object with properties: fields, order
   * @returns {Promise<Object>} - Response with teams list and pagination info
   */
  static async getTeamsAsync({ filters, pagination, sorting } = {}) {
    const { searchKeyword = null, is_active = null } = filters;
    const { page, limit } = pagination;

    try {
      let allowFullRecords = false;
      if (page == 0 && limit == 0) allowFullRecords = true;

      let orderBy = 'created_at DESC';
      if (sorting.fields?.length > 0) {
        orderBy = sorting.fields.map(({ field, order }) => `${field} ${order?.toUpperCase()}`).join(', ');
      }

      // Initialize query with base conditions
      let query = this.select(
        `teams.ID, teams.name, teams.description, COUNT(DISTINCT tm.user_id) AS member_count, teams.is_active, teams.manager_id,
         CASE WHEN NULLIF( TRIM( CONCAT( manager.first_name, ' ', manager.last_name) ), '' ) IS NOT NULL THEN TRIM( CONCAT( manager.first_name, ' ', manager.last_name ) ) ELSE manager.username END AS manager_name, teams.created_at`
      )
        .leftJoin('users AS manager | (teams.manager_id = manager.ID)')
        .leftJoin('team_members AS tm | (teams.ID = tm.team_id AND tm.is_active = 1 AND tm.trashed_at IS NULL)')
        .orWhere(`teams.trashed_at = 0 | teams.trashed_at IS NULL`)
        .groupBy('teams.ID')
        .orderBy(orderBy);

      // Apply is_active filter
      query.dataSet = [];
      if (is_active !== null) {
        query = query.where(`teams.is_active = ?`);
        query.dataSet.push(is_active);
      }

      if (searchKeyword) query = this.applySearchFilter(query, searchKeyword, ['name', 'description']);

      // Execute the query with or without pagination
      const result = allowFullRecords ? await query.get() : await query.paginate(page, limit);

      // Handle potential SQL errors
      if (result.error || (result.payload && result.payload.error)) {
        logger.error('Error in getTeams:', result);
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
      logger.error('Error in getTeams:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Retrieves team details by team ID.
   * @param {number} ID - Team ID.
   * @returns {Promise<Object>} Resolves with team details or an error object.
   */
  static async getTeamDetailsAsync(ID = null) {
    try {
      let query = this.select(
        `teams.ID, teams.name, teams.description, COUNT(DISTINCT tm.user_id) AS member_count,
         GROUP_CONCAT(
           DISTINCT CONCAT(
             member.username,
             IF(tm.role_in_team != 'member', CONCAT(' (', tm.role_in_team, ')'), '')
           )
           ORDER BY 
             CASE tm.role_in_team 
               WHEN 'lead' THEN 1 
               WHEN 'deputy' THEN 2 
               ELSE 3 
             END,
             member.username
           SEPARATOR ', '
         ) AS members,
         teams.is_active, teams.manager_id,
         CASE WHEN NULLIF( TRIM( CONCAT( manager.first_name, ' ', manager.last_name) ), '' ) IS NOT NULL THEN TRIM( CONCAT( manager.first_name, ' ', manager.last_name ) ) ELSE manager.username END AS manager_name, teams.created_at, teams.updated_at`
      )
        .leftJoin('users AS manager | (teams.manager_id = manager.ID)')
        .leftJoin('team_members AS tm | (teams.ID = tm.team_id AND tm.is_active = 1 AND tm.trashed_at IS NULL)')
        .leftJoin('users AS member | (tm.user_id = member.ID)')
        .orWhere(`teams.trashed_at = 0 | teams.trashed_at IS NULL`)
        .where(`teams.ID = ?`)
        .groupBy('teams.ID');
      query.dataSet = [ID];

      const result = await query.find();
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while getting team details',
        };
      }
      if (!result.ID) return { error: MessageCode.NO_DATA, message: 'Team not found' };

      return result;
    } catch (error) {
      logger.error('Error in getTeamDetails:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Saves a new team or updates an existing team.
   * @param {Object} data - Team details to save (name, description, manager_id, is_active)
   * @param {number|string} ID - Optional team ID to update an existing team
   * @returns {Promise<Object>} Resolves with saved team details or an error object
   */
  static async saveTeamDetailsAsync(data, ID = null) {
    try {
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
          message: result.error?.sqlMessage || 'Error while saving team details',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in save team details:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Deletes a team by its ID.
   * @param {number|string} ID - Team ID to delete.
   * @returns {Promise<Object>} Resolves with the deleted team details or an error object.
   */
  static async deleteTeamAsync(ID = null) {
    try {
      const result = await this.where(`ID = ${ID}`).orWhere(`trashed_at = 0 | trashed_at IS NULL`).trash();

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while deleting team',
        };
      }
      if (result.affectedRows === 0) {
        return {
          error: MessageCode.NO_DATA,
          message: 'Team not found',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in delete team:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Adds a user to a team.
   * @param {number} teamId - Team ID
   * @param {Object} memberData - Member data (user_id, role_in_team, is_active)
   * @returns {Promise<Object>} Resolves with created member record or an error object
   */
  static async addTeamMemberAsync(teamId, memberData) {
    try {
      const { user_id, role_in_team = 'member', is_active = true } = memberData;

      // Check if user is already a member
      const existing = await TeamMembersModel.select('*')
        .where(`team_id = ${teamId}`)
        .where(`user_id = ${user_id}`)
        .orWhere(`trashed_at IS NULL | trashed_at = 0`)
        .find();

      if (existing.ID || existing.user_id) {
        return {
          error: MessageCode.DUPLICATE_ERROR,
          message: 'User is already a member of this team',
        };
      }

      const result = await TeamMembersModel.create({
        team_id: teamId,
        user_id,
        role_in_team,
        is_active,
        joined_at: GeneralHelper.getCurrentTimestamp(),
      });

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while adding team member',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in add team member:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Removes a user from a team (soft delete).
   * @param {number} teamId - Team ID
   * @param {number} userId - User ID
   * @returns {Promise<Object>} Resolves with deletion result or an error object
   */
  static async removeTeamMemberAsync(teamId, userId) {
    try {
      const result = await TeamMembersModel.where(`team_id = ${teamId}`)
        .where(`user_id = ${userId}`)
        .orWhere(`trashed_at IS NULL | trashed_at = 0`)
        .trash();

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while removing team member',
        };
      }
      if (result.affectedRows === 0) {
        return {
          error: MessageCode.NO_DATA,
          message: 'Team member not found',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in remove team member:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Updates a team member's role or status.
   * @param {number} teamId - Team ID
   * @param {number} userId - User ID
   * @param {Object} updateData - Data to update (role_in_team, is_active)
   * @returns {Promise<Object>} Resolves with update result or an error object
   */
  static async updateTeamMemberRoleAsync(teamId, userId, updateData) {
    try {
      const result = await TeamMembersModel.where(`team_id = ${teamId}`)
        .where(`user_id = ${userId}`)
        .orWhere(`trashed_at IS NULL | trashed_at = 0`)
        .update(updateData);

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while updating team member role',
        };
      }
      if (result.affectedRows === 0) {
        return {
          error: MessageCode.NO_DATA,
          message: 'Team member not found',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in update team member role:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Gets all active members of a team.
   * @param {number} teamId - Team ID
   * @returns {Promise<Object>} Resolves with array of team members or an error object
   */
  static async getTeamMembersAsync(teamId) {
    try {
      const query = TeamMembersModel.select(
        `team_members.team_id, team_members.user_id, u.username, u.email, u.first_name, u.last_name, team_members.joined_at, team_members.role_in_team, team_members.is_active, team_members.created_at
         `
      )
        .join('users AS u | (team_members.user_id = u.ID)')
        .where(`team_members.team_id = ?`)
        .where(`team_members.is_active = 1`)
        .orWhere(`team_members.trashed_at IS NULL | team_members.trashed_at = 0`)
        .orderBy('team_members.role_in_team ASC, u.username ASC');
      query.dataSet = [teamId];

      const result = await query.get();

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while getting team members',
        };
      }
      if (!result?.length) return { error: MessageCode.NO_DATA, message: 'No members found' };

      return { payload: Array.isArray(result) ? result : Object.values(result) };
    } catch (error) {
      logger.error('Error in get team members:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }
}

module.exports = TeamService;
