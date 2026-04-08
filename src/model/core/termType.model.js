const Model = require('./model');

class TermTypeModel extends Model {
  static tableName = 'term_type';
  static key = 'term_type.ID';
  static sqlObj = this.sign();
  static created_at = true;
  static created_by = true;
  static updated_at = true;
  static updated_by = true;
  static trashed_at = true;
  static trashed_by = true;
}

module.exports = TermTypeModel;
