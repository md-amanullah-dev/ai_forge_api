const Model = require('./core/model');

class RolesModel extends Model {
  static tableName = 'roles';
  static key = 'roles.ID';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_by = false;
  static trashed_by = false;
  static rules = {
    name: 'required|string|unique|label:Role Name',
    slug: 'required|string|unique|label:Role Slug',
    description: 'string|label:Role Description',
    is_system_role: 'boolean|label:Is System Role',
    parent: 'int|label:Parent Role ID',
  };
}

class RoleModuleModel extends Model {
  static tableName = 'role_module';
  static key = 'role_module.ID';
  static sqlObj = this.sign();
  static created_at = false;
  static created_by = false;
  static updated_at = false;
  static updated_by = false;
  static trashed_at = false;
  static trashed_by = false;
  static rules = {
    role_id: 'required|int|label:Role ID',
    module_id: 'required|int|label:Module ID',
  };
}

class UserRolesModel extends Model {
  static tableName = 'user_roles';
  static sqlObj = this.sign();
  static trashed_at = false;
  static trashed_by = false;
  static rules = {
    role_id: 'required|int|label:Role ID',
    user_id: 'required|int|label:User ID',
    module_id: 'required|int|label:Module ID',
    a_add: 'boolean|label:Can Add',
    a_edit: 'boolean|label:Can Edit',
    a_delete: 'boolean|label:Can Delete',
    a_view: 'boolean|label:Can View',
    a_full: 'boolean|label:Full Access',
    priority: 'int|label:Priority',
  };
}

module.exports = { RolesModel, RoleModuleModel, UserRolesModel };
