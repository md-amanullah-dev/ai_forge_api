const Model = require('./core/model');

class OTPModel extends Model {
  static tableName = 'otp';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_at = false;
  static updated_by = false;
  static trashed_at = false;
  static trashed_by = false;
  static rules = {
    code: 'required|string|label:OTP Code',
    phone_code: 'string|max-length:8|label:Phone Code',
    user_identity: 'required|string|label:User Identity (phone number or email address)',
    to_type: 'int|values:1,2,12|label:Delivery channel',
    purpose: 'string|label:Context or reason for OTP generation',
    access_token: 'required|string|label:Access Token',
    valid_upto: 'required|int|label:Valid Upto UNIX Timestamp',
    verified_at: 'int|label:Verified At UNIX Timestamp',
    attempt_allowed: 'int|label:Total Attempt',
    attempted: 'int|label:Attempted',
  };
}

module.exports = { OTPModel };
