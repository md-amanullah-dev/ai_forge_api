const router = require('express').Router();

const { authenticateUserToken, checkAccessAndPermission } = require('@/middleware');

const accessCtrl = require('@/controllers/IAM/access.controller');
const moduleCtrl = require('@/controllers/IAM/module.controller');
const roleCtrl = require('@/controllers/IAM/role.controller');

// Validate User
router.use('/admin', authenticateUserToken);

// Manage Users
router.get('/admin/users', checkAccessAndPermission('admin', 'view'), accessCtrl.getListAsync);
router.post('/admin/users', checkAccessAndPermission('admin', 'add'), accessCtrl.addUserAsync);
router.put('/admin/users/:ID', checkAccessAndPermission('admin', 'edit'), accessCtrl.updateUserAsync);
router.get('/admin/users/:ID', checkAccessAndPermission('admin', 'view'), accessCtrl.getUserDetailsAsync);
router.delete('/admin/users/:ID', checkAccessAndPermission('admin', 'delete'), accessCtrl.deleteUserAsync);
router.patch('/admin/users/:ID/status', checkAccessAndPermission('admin', 'edit'), accessCtrl.updateUserStatusAsync);

// Manage Modules
router.get('/admin/modules', checkAccessAndPermission('admin', 'view'), moduleCtrl.getListAsync);

// Manage Roles
router.post('/admin/roles', checkAccessAndPermission('admin', 'add'), roleCtrl.addRoleAsync);
router.get('/admin/roles', checkAccessAndPermission('admin', 'view'), roleCtrl.getListAsync);
router.put('/admin/roles/:ID', checkAccessAndPermission('admin', 'edit'), roleCtrl.updateRoleAsync);
router.get('/admin/roles/:ID', checkAccessAndPermission('admin', 'view'), roleCtrl.getRoleDetailsAsync);
router.delete('/admin/roles/:ID', checkAccessAndPermission('admin', 'delete'), roleCtrl.deleteRoleAsync);
router.get('/admin/roles/module/list', checkAccessAndPermission('admin', 'view'), roleCtrl.getRoleModulesAsync);
router.post('/admin/roles/module/mapping', checkAccessAndPermission('admin', 'edit'), roleCtrl.roleModuleMappingAsync);

module.exports = router;
