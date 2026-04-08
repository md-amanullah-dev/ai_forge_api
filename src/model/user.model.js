const Model = require('./core/model');

class UserModel extends Model {
  static tableName = 'users';
  static key = 'users.ID';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_by = false;
  static trashed_by = false;
  static rules = {
    uuid: 'required|uuid|unique|label:UUID',
    username: 'required|string|unique|label:Username',
    email: 'required|email|unique|label:Email',
    password_hash: 'required|string|label:Password Hash',
    first_name: 'string|label:First Name',
    last_name: 'string|label:Last Name',
    phone: 'phone|label:Phone',
    avatar_url: 'url|label:Avatar URL',
    is_active: 'boolean|label:Is Active',
    is_verified: 'boolean|label:Is Verified',
    email_verified_at: 'int|label:Email Verified At UNIX Timestamp',
    verification_token: 'string|label:Verification Token',
    reset_token: 'string|label:Reset Token',
    reset_token_expires_at: 'int|label:Reset Token Expires At UNIX Timestamp',
    last_login_at: 'int|label:Last Login At UNIX Timestamp',
    login_attempts: 'int|label:Login Attempts',
    locked_until: 'int|label:Locked Until UNIX Timestamp',
  };
}

class UserSessionsModel extends Model {
  static tableName = 'user_sessions';
  static key = 'user_sessions.ID';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_at = false;
  static updated_by = false;
  static trashed_at = false;
  static trashed_by = false;
  static rules = {
    user_id: 'required|int|label:User ID',
    session_token: 'required|string|label:Session Token',
    refresh_token: 'string|label:Refresh Token',
    device_info: 'string|label:Device Info',
    ip_address: 'string|label:IP Address',
    user_agent: 'string|label:User Agent',
    is_active: 'boolean|label:Is Active',
    expires_at: 'required|int|label:Token Expires At UNIX Timestamp',
    refresh_expires_at: 'int|label:Refresh Token Expires At UNIX Timestamp',
    created_at: 'int|label:Created At UNIX Timestamp',
    last_used_at: 'int|label:Last Used At UNIX Timestamp',
  };
}

module.exports = { UserModel, UserSessionsModel };
