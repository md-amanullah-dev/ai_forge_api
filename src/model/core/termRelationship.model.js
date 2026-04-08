const Model = require('./model');

class TermRelationshipModel extends Model {
  static tableName = 'term_relationships';
  // No single primary key in schema; avoid key-based operations
  static key = '';
  static sqlObj = this.sign();
  static created_at = false;
  static created_by = false;
  static updated_at = false;
  static updated_by = false;
  static trashed_at = false;
  static trashed_by = false;
}

module.exports = TermRelationshipModel;
