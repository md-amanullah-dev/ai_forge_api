const Model = require('./model');

class TermModel extends Model {
  // constructor() {
  //   super('terms');
  // }
  static tableName = 'terms';
  static key = 'terms.ID';
  static sqlObj = this.sign();
  static created_at = false;
  static created_by = false;
  static updated_at = false;
  static updated_by = false;
  static trashed_at = false;
  static trashed_by = false;
}

module.exports = TermModel;
