const Model = require('./core/model');

class ModuleModel extends Model {
  static tableName = 'modules';
  static key = 'modules.ID';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_at = false;
  static updated_by = false;
  static trashed_at = false;
  static trashed_by = false;
  static rules = {
    name: 'required|string|unique|label:Module Name',
    slug: 'required|string|unique|label:Module Slug',
    description: 'string|label:Module Description',
    path: 'string|label:Module Path',
    icon: 'string|label:Module Icon',
    is_active: 'boolean|label:Is Active',
    is_system_module: 'boolean|label:Is System Module',
    parent_id: 'int|label:Parent Module ID',
    priority: 'int|label:Priority',
  };
}

module.exports = { ModuleModel };
