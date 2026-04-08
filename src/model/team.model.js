const Model = require('./core/model');

class TeamModel extends Model {
  static tableName = 'teams';
  static key = 'teams.ID';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_by = false;
  static trashed_by = false;
  static rules = {
    name: 'required|string|label:Name',
    description: 'string|label:Description',
    manager_id: 'int|int|label:Manager ID',
    is_active: 'boolean|label:Is Active',
  };
}

class TeamMembersModel extends Model {
  static tableName = 'team_members';
  static key = 'team_members.ID';
  static sqlObj = this.sign();
  static created_by = false;
  static updated_by = false;
  static trashed_by = false;
  static rules = {
    team_id: 'required|int|label:Team ID',
    user_id: 'required|int|label:User ID',
    joined_at: 'int|label:Joined At UNIX Timestamp',
    role_in_team: 'string|values:member,lead,deputy|label:Role In Team',
    is_active: 'boolean|label:Is Active',
  };
}

module.exports = { TeamModel, TeamMembersModel };
