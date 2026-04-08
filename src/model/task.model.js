const Model = require('./core/model');

class TaskModel extends Model {
  static tableName = 'tasks';
  static key = 'tasks.ID';
  static sqlObj = this.sign();
  static trashed_by = false;
  static rules = {
    uuid: 'required|uuid|label:UUID',
    title: 'required|string|label:Title',
    description: 'string|label:Description',
    due_date: 'int|label:Due Date',
    priority: 'string|values:low,medium,high,urgent|label:Priority',
    status: 'string|values:pending,in_progress,completed,blocked,cancelled|label:Status',
    task_type: 'string|values:personal,team,project|label:Task Type',
    estimated_hours: 'float|label:Is Verified',
    actual_hours: 'float|label:Email Verified At UNIX Timestamp',
    completion_percentage: 'int|label:Completion Percentage',
    team_id: 'int|label:Team ID',
    parent_task_id: 'int|label:Parent Task ID',
    is_recurring: 'boolean|label:Is Recurring',
    recurrence_pattern: 'string|label:Recurrence Pattern',
    next_recurrence_date: 'int|label:Next Recurrence At UNIX Timestamp',
    completed_at: 'int|label:Completed At UNIX Timestamp',
  };
}

class TaskAssignmentModel extends Model {
  static tableName = 'task_assignments';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_at = false;
  static updated_by = false;
  static trashed_at = false;
  static trashed_by = false;
  static rules = {
    task_id: 'required|int|label:Task ID',
    user_id: 'required|int|label:User ID',
    assigned_by: 'required|int|label:Assigned By',
    assigned_at: 'required|int|label:Assigned At UNIX Timestamp',
    completed_at: 'int|label:Completed At UNIX Timestamp',
    is_primary_assignee: 'boolean|label:Is Primary Assignee',
    notes: 'string|label:Notes',
  };
}

class TaskCommentModel extends Model {
  static tableName = 'task_comments';
  static key = 'task_comments.ID';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_by = false;
  static trashed_at = false;
  static trashed_by = false;
  static rules = {
    task_id: 'required|int|label:Task ID',
    user_id: 'required|int|label:User ID',
    comment: 'required|string|label:Comment',
    parent_comment_id: 'int|label:Parent Comment ID',
    attachments: 'json-array|label:Attachments',
    is_edited: 'required|boolean|label:Is Edited',
    edited_at: 'required|int|label:Edited At UNIX Timestamp',
    deleted_at: 'required|int|label:Deleted At UNIX Timestamp',
  };
}

module.exports = { TaskModel, TaskAssignmentModel, TaskCommentModel };
