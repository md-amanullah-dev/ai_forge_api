const { MessageCode } = require('@/types');

const GeneralHelper = require('@/helpers/general.helper');

const { createModuleLogger } = require('@/logger');
const logger = createModuleLogger('TaskService');

const { TaskModel, TaskAssignmentModel, TaskCommentModel } = require('@/model/task.model');
const { TeamModel } = require('@/model/team.model');
const { UserModel } = require('@/model/user.model');

class TaskService {
  /**
   * Retrieves a list of task based on the provided filters.
   * @param {Object} filters - Filter object with properties: type, status, priority, searchKeyword
   * @param {Object} pagination - Pagination object with properties: page, limit
   * @param {Object} sorting - Sorting object with properties: fields, order
   * @returns {Promise<Object>} - Response with task list and pagination info
   */
  static async getTasksAsync({ filters, pagination, sorting } = {}) {
    const { type, status, priority, searchKeyword } = filters;
    const { page, limit } = pagination;

    try {
      let allowFullRecords = false;
      if (page == 0 && limit == 0) allowFullRecords = true;

      let orderBy = 'created_at DESC';
      if (sorting.fields?.length > 0) {
        orderBy = sorting.fields.map(({ field, order }) => `${field} ${order?.toUpperCase()}`).join(', ');
      }

      // Initialize query with base conditions
      let query = TaskModel.select(
        `tasks.ID, tasks.title, tasks.description, CASE WHEN NULLIF( TRIM( CONCAT( creator.first_name, ' ', creator.last_name) ), '' ) IS NOT NULL THEN TRIM( CONCAT( creator.first_name, ' ', creator.last_name ) ) ELSE creator.username END AS created_by, tasks.due_date, tasks.priority, tasks.status, tasks.task_type, tasks.estimated_hours, tasks.actual_hours, tasks.completion_percentage, tasks.completed_at, tasks.tags, tasks.is_recurring, tasks.recurrence_pattern, tasks.next_recurrence_date, tasks.created_at, tasks.updated_at`
      )
        .leftJoin(`users AS creator | (tasks.created_by = creator.ID)`)
        .orWhere(`tasks.trashed_at = 0 | tasks.trashed_at IS NULL`)
        .orderBy(orderBy);

      // Apply additional conditions based on filters
      query.dataSet = [];
      if (type) {
        query = TaskModel.where(`task_type = ?`);
        query.dataSet.push(type);
      }
      if (status) {
        query = TaskModel.where(`status = ?`);
        query.dataSet.push(status);
      }
      if (priority) {
        query = TaskModel.where(`priority = ?`);
        query.dataSet.push(priority);
      }
      if (searchKeyword) query = TaskModel.applySearchFilter(query, searchKeyword, ['title', 'description']);

      // Execute the query with or without pagination
      const result = allowFullRecords ? await query.get() : await query.paginate(page, limit);

      // Handle potential SQL errors
      if (result.error || (result.payload && result.payload.error)) {
        logger.error('Error in get tasks:', result);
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
      logger.error('Error in get tasks:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Retrieves task details by task ID.
   * @param {number} ID - Task ID.
   * @returns {Promise<Object>} Resolves with task details or an error object.
   */
  static async getTaskDetailsAsync(ID = null) {
    try {
      let query = TaskModel.select(
        `tasks.ID, tasks.uuid, tasks.parent_task_id, tasks.title, tasks.description, CASE WHEN NULLIF( TRIM( CONCAT( creator.first_name, ' ', creator.last_name) ), '' ) IS NOT NULL THEN TRIM( CONCAT( creator.first_name, ' ', creator.last_name ) ) ELSE creator.username END AS created_by, tasks.team_id, team.name AS team_name, tasks.due_date, tasks.priority, tasks.status, tasks.task_type, tasks.estimated_hours, tasks.actual_hours, tasks.completion_percentage, tasks.completed_at, GROUP_CONCAT(DISTINCT CONCAT(assignee.username, IF(ta.is_primary_assignee = 1, ' (Primary)', '')) SEPARATOR ', ') AS assignees, GROUP_CONCAT(DISTINCT assignee.ID SEPARATOR ',') AS assignee_ids, (SELECT COUNT(*) FROM task_comments tc WHERE tc.task_id = tasks.ID AND tc.deleted_at IS NULL) AS comment_count, tasks.tags, tasks.metadata, tasks.is_recurring, tasks.recurrence_pattern, tasks.next_recurrence_date, tasks.created_at, tasks.updated_at`
      )
        .leftJoin('users AS creator | (tasks.created_by = creator.ID)')
        .leftJoin('teams AS team | (tasks.team_id = team.ID)')
        .leftJoin('task_assignments AS ta | (tasks.ID = ta.task_id)')
        .leftJoin('users AS assignee | (ta.user_id = assignee.ID)')
        .orWhere(`tasks.trashed_at = 0 | tasks.trashed_at IS NULL`)
        .where(`tasks.ID = ?`)
        .groupBy('tasks.ID');
      query.dataSet = [ID];

      const result = await query.find();
      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while getting task details',
        };
      }
      if (!result.ID) return { error: MessageCode.NO_DATA, message: 'Task not found' };

      // Parse assignee_ids to array if exists
      if (result.assignee_ids) {
        result.assignee_ids = result.assignee_ids.split(',').map((id) => parseInt(id));
      }

      return result;
    } catch (error) {
      logger.error('Error in getTaskDetails:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Saves a new task or updates an existing one.
   * @param {Object} data - Task data to save
   * @param {number} [ID=null] - Task ID for update (optional)
   * @returns {Promise<Object>} - Response with created/updated task or error
   */
  static async saveTaskAsync(data, ID = null) {
    try {
      if (!data) return;

      let task = {};
      if (!ID) {
        // Create new task if not exists
        const uuid = GeneralHelper.generateUUID();
        task = await TaskModel.create({ ...data, uuid });
      } else {
        // Update existing task
        task = await TaskModel.where(`ID = ${ID}`).update(data);
      }

      // Check if there is any error
      if (task.error) {
        if (['DUPLICATE_ERROR', 'VALIDATION_ERROR'].includes(task.error)) return task;
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: task.error?.sqlMessage || 'Error while saving task details',
        };
      }

      return task;
    } catch (error) {
      logger.error('Error in save task:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }

  /**
   * Deletes a task by its ID.
   * @param {number|string} ID - Task ID to delete.
   * @returns {Promise<Object>} Resolves with the deleted task details or an error object.
   */
  static async deleteTaskAsync(ID = null) {
    try {
      const result = await TaskModel.where(`ID = ${ID}`).orWhere(`trashed_at = 0 | trashed_at IS NULL`).trash();

      if (result.error) {
        return {
          error: MessageCode.INTERNAL_SERVER_ERROR,
          message: result.error?.sqlMessage || 'Error while deleting task',
        };
      }
      if (result.affectedRows === 0) {
        return {
          error: MessageCode.NO_DATA,
          message: 'Task not found',
        };
      }

      return result;
    } catch (error) {
      logger.error('Error in delete task:', error);
      return { error: MessageCode.INTERNAL_SERVER_ERROR, message: error.message || 'Something went wrong' };
    }
  }
}

module.exports = TaskService;
