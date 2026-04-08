/**
 * Services Index
 * Centralized import/export for all services
 * This allows importing all services from a single location
 */

// Core Services
const AuthService = require('./auth.service');
const AccessService = require('./IAM/access.service');
const ModuleService = require('./IAM/module.service');
const RoleService = require('./IAM/role.service');
const LogsService = require('./logs.service');
const { sendMail } = require('./mail.service');
const MasterService = require('./master.service');
const OTPService = require('./otp.service');
const TaskService = require('./task.service');
const TaskAssignmentService = require('./taskAssignment.service');
const TeamService = require('./team.service');
const { sendOTP } = require('./third_party/gupshup.service');
const { sendMsg91SMS, sendMsg91OTPSMS, Msg91SMSService } = require('./third_party/msg91.service');
const UserService = require('./user.service');

module.exports = {
  // Core Services
  AuthService,
  ModuleService,
  RoleService,
  AccessService,
  LogsService,
  MasterService,
  OTPService,
  TaskService,
  TaskAssignmentService,
  TeamService,
  UserService,

  // Utility Services
  sendMail,

  // Third-party Services
  Msg91SMSService,
  sendMsg91SMS,
  sendMsg91OTPSMS,
  sendOTP,

  // Aliases for backward compatibility
  Auth: AuthService,
  Modules: ModuleService,
  Logs: LogsService,
  Master: MasterService,
  OTP: OTPService,
  Tasks: TaskService,
  TaskAssignment: TaskAssignmentService,
  Teams: TeamService,
  Users: UserService,
};
