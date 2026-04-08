const router = require('express').Router();

const { authenticateUserToken, checkAccessAndPermission } = require('@/middleware');

const teamCtrl = require('@/controllers/team.controller');

router.use('/teams', authenticateUserToken);

// Manage Teams
router.post('/teams', checkAccessAndPermission('teams', 'add'), teamCtrl.addTeamAsync);
router.get('/teams', checkAccessAndPermission('teams', 'view'), teamCtrl.getListAsync);
router.get('/teams/:ID', checkAccessAndPermission('teams', 'view'), teamCtrl.getTeamDetailsAsync);
router.put('/teams/:ID', checkAccessAndPermission('teams', 'edit'), teamCtrl.updateTeamAsync);
router.delete('/teams/:ID', checkAccessAndPermission('teams', 'delete'), teamCtrl.deleteTeamAsync);

// Manage Team Members
router.post('/teams/:ID/members', checkAccessAndPermission('teams', 'add'), teamCtrl.addTeamMemberAsync);
router.get('/teams/:ID/members', checkAccessAndPermission('teams', 'view'), teamCtrl.getTeamMembersAsync);
router.put('/teams/:ID/members/:userId', checkAccessAndPermission('teams', 'edit'), teamCtrl.updateTeamMemberRoleAsync);
router.delete('/teams/:ID/members/:userId', checkAccessAndPermission('teams', 'delete'), teamCtrl.removeTeamMemberAsync);

module.exports = router;
