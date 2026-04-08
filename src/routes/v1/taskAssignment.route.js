const router = require('express').Router();

const { authenticateUserToken, checkAccessAndPermission } = require('@/middleware');

const taskAssignmentCtrl = require('@/controllers/taskAssignment.controller');

router.use('/tasks', authenticateUserToken);
router.use('/users', authenticateUserToken);

router.post('/tasks/:taskId/assign', checkAccessAndPermission('tasks', 'add'), taskAssignmentCtrl.assignTaskAsync);
router.delete('/tasks/:taskId/assign/:userId', checkAccessAndPermission('tasks', 'delete'), taskAssignmentCtrl.unassignTaskAsync);
router.put('/tasks/:taskId/assign/:userId', checkAccessAndPermission('tasks', 'edit'), taskAssignmentCtrl.updateAssignmentAsync);
router.get('/tasks/:taskId/assignments', checkAccessAndPermission('tasks', 'view'), taskAssignmentCtrl.getTaskAssignmentsAsync);
router.get('/users/:userId/tasks', checkAccessAndPermission('tasks', 'view'), taskAssignmentCtrl.getUserTasksAsync);

module.exports = router;
