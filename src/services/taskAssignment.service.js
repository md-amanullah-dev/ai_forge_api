const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('TaskAssignmentService');

const { TaskModel, TaskAssignmentModel } = require('@/model/task.model');
const { TeamModel, TeamMembersModel } = require('@/model/team.model');
const { UserModel } = require('@/model/user.model');

class TaskAssignmentService {
  /**
   * Assigns a task to a user with authorization check.
   * @param {number} taskId - Task ID
   * @param {Object} assignmentData - Assignment data (user_id, assigned_by, is_primary_assignee, notes)
   * @returns {Promise<Object>} Resolves with created assignment or an error object
   */
  static async assignTaskAsync(taskId, assignmentData) {
    try {
      const { user_id, assigned_by, is_primary_assignee = false, notes = null } = assignmentData;

      // Get task details to check team association
      let taskQuery = TaskModel.select('*').where(`ID = ?`).orWhere(`trashed_at IS NULL | trashed_at = 0`);
      taskQuery.dataSet = [taskId];
      const task = await taskQuery.find();

      if (!task.ID) {
        return { error: MessageCode.NO_DATA, message: 'Task not found' };
      }

      // If task has a team, check authorization
      if (task.team_id) {
        const authCheck = await this.checkAssignmentAuthorization(assigned_by, user_id, task.team_id);
        if (!authCheck.authorized) {
          return {
            error: MessageCode.FORBIDDEN,
            message: authCheck.message || 'You are not authorized to assign this task',
          };
        }
      }

      // Check if already assigned
      let existingQuery = TaskAssignmentModel.select('*').where(`task_id = ?`).where(`user_id = ?`);
      existingQuery.dataSet = [taskId, user_id];
      const existing = await existingQuery.find();

      if (existing.task_id) {
        return {
          error: MessageCode.DUPLICATE_ERROR,
          message: 'Task is already assigned to this user',
        };
      }

      const result = await TaskAssignmentModel.create({
        task_id: taskId,
        user_id,
        assigned_by,
        assigned_at: GeneralHelper.getCurrentTimestamp(),
        completed_at: 0,
        is_primary_assignee,
        notes,
      });

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while assigning task',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in assign task:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Removes a user assignment from a task.
   * @param {number} taskId - Task ID
   * @param {number} userId - User ID
   * @returns {Promise<Object>} Resolves with deletion result or an error object
   */
  static async unassignTaskAsync(taskId, userId) {
    try {
      const result = await TaskAssignmentModel.where(`task_id = ${taskId}`).where(`user_id = ${userId}`).delete();

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while unassigning task',
        };
      }
      if (result.affectedRows === 0) {
        return {
          error: MessageCode.NO_DATA,
          message: 'Task assignment not found',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in unassign task:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Updates assignment details.
   * @param {number} taskId - Task ID
   * @param {number} userId - User ID
   * @param {Object} updateData - Data to update (is_primary_assignee, notes)
   * @returns {Promise<Object>} Resolves with update result or an error object
   */
  static async updateAssignmentAsync(taskId, userId, updateData) {
    try {
      const result = await TaskAssignmentModel.where(`task_id = ${taskId}`).where(`user_id = ${userId}`).update(updateData);

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while updating assignment',
        };
      }
      if (result.affectedRows === 0) {
        return {
          error: MessageCode.NO_DATA,
          message: 'Task assignment not found',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in update assignment:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Gets all assignments for a task.
   * @param {number} taskId - Task ID
   * @returns {Promise<Object>} Resolves with array of assignments or an error object
   */
  static async getTaskAssignmentsAsync(taskId) {
    try {
      const query = TaskAssignmentModel.select(
        `task_assignments.*,
         u.username,
         u.email,
         u.first_name,
         u.last_name,
         CASE WHEN NULLIF( TRIM( CONCAT( assigner.first_name, ' ', assigner.last_name) ), '' ) IS NOT NULL THEN TRIM( CONCAT( assigner.first_name, ' ', assigner.last_name ) ) ELSE assigner.username END AS assigned_by_username`
      )
        .join('users AS u | (task_assignments.user_id = u.ID)')
        .join('users AS assigner | (task_assignments.assigned_by = assigner.ID)')
        .where(`task_assignments.task_id = ?`)
        .orderBy('task_assignments.is_primary_assignee DESC, u.username ASC');
      query.dataSet = [taskId];

      const result = await query.get();

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while getting task assignments',
        };
      }
      if (!result?.length) return { error: MessageCode.NO_DATA, message: 'No assignments found' };

      return { payload: Array.isArray(result) ? result : Object.values(result) };
    } catch (error) {
      logger.error('Error in get task assignments:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Gets all tasks assigned to a user.
   * @param {number} userId - User ID
   * @param {Object} options - Filter, pagination, and sorting options
   * @returns {Promise<Object>} Resolves with array of tasks or an error object
   */
  static async getUserTasksAsync(userId, { filters = {}, pagination = {}, sorting = {} } = {}) {
    try {
      const { status = null, priority = null } = filters;
      const { page, limit } = pagination;

      let allowFullRecords = false;
      if (page == 0 && limit == 0) allowFullRecords = true;

      let orderBy = 'tasks.due_date ASC, tasks.created_at DESC';
      if (sorting.fields?.length > 0) {
        orderBy = sorting.fields.map(({ field, order }) => `tasks.${field} ${order?.toUpperCase()}`).join(', ');
      }

      let query = TaskModel.select(
        `tasks.*,
         creator.username AS creator_username,
         team.name AS team_name,
         ta.is_primary_assignee,
         ta.assigned_at,
         ta.notes AS assignment_notes`
      )
        .join('task_assignments AS ta | (tasks.ID = ta.task_id)')
        .join('users AS creator | (tasks.created_by = creator.ID)')
        .leftJoin('teams AS team | (tasks.team_id = team.ID)')
        .where(`ta.user_id = ?`)
        .orWhere(`tasks.trashed_at IS NULL | tasks.trashed_at = 0`)
        .orderBy(orderBy);

      query.dataSet = [userId];
      if (status) {
        query = query.where(`tasks.status = ?`);
        query.dataSet.push(status);
      }
      if (priority) {
        query = query.where(`tasks.priority = ?`);
        query.dataSet.push(priority);
      }

      const result = allowFullRecords ? await query.get() : await query.paginate(page, limit);

      if (result.error || (result.payload && result.payload.error)) {
        logger.error('Error in getUserTasks:', result);
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || result.payload?.error?.sqlMessage || 'Something went wrong',
        };
      }

      const dataList = allowFullRecords ? result : result.payload;
      if (!dataList?.length) return { error: MessageCode.NO_DATA, message: 'No tasks found' };

      if (allowFullRecords) {
        return {
          payload: Array.isArray(dataList) ? dataList : Object.values(dataList),
        };
      }

      return { data: dataList, paginationInfo: result.paginationInfo };
    } catch (error) {
      logger.error('Error in get user tasks:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Checks if a user is authorized to assign tasks to another user.
   * Authorization is granted if the assigner is a manager of a team that the assignee is a member of.
   * @param {number} assignerId - User ID of the person assigning
   * @param {number} assigneeId - User ID of the person being assigned
   * @param {number} teamId - Team ID associated with the task
   * @returns {Promise<Object>} Resolves with authorization status
   */
  static async checkAssignmentAuthorization(assignerId, assigneeId, teamId) {
    try {
      // Check if assigner is the manager of the team
      let teamQuery = TeamModel.select('*').where(`ID = ?`).orWhere(`trashed_at IS NULL | trashed_at = 0`);
      teamQuery.dataSet = [teamId];
      const team = await teamQuery.find();

      if (!team.ID) {
        return { authorized: false, message: 'Team not found' };
      }

      if (team.manager_id === assignerId) {
        // Check if assignee is a member of the team
        let membershipQuery = TeamMembersModel.select('*')
          .where(`team_id = ?`)
          .where(`user_id = ?`)
          .where(`is_active = 1`)
          .orWhere(`trashed_at IS NULL | trashed_at = 0`);
        membershipQuery.dataSet = [teamId, assigneeId];

        const membership = await membershipQuery.find();
        if (membership.user_id) {
          return { authorized: true };
        } else {
          return { authorized: false, message: 'User is not a member of this team' };
        }
      }

      return { authorized: false, message: 'Only team managers can assign tasks to team members' };
    } catch (error) {
      logger.error('Error in check assignment authorization:', error);
      return { authorized: false, message: 'Error checking authorization' };
    }
  }
}

module.exports = TaskAssignmentService;
