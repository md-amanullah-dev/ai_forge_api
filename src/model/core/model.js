const DB = require('@/utils/dbClass.util');

class Model extends DB {
  static tableName = '';
  static key = '';
  static sqlObj = this.sign();
  static rules = {};

  static created_at = true;
  static updated_at = true;
  static created_by = true;
  static updated_by = true;
  static trashed_at = true;
  static trashed_by = true;
}

module.exports = Model;
