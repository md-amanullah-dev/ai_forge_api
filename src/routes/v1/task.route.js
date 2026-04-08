const router = require('express').Router();

const { authenticateUserToken, checkAccessAndPermission } = require('@/middleware');

const taskCtrl = require('@/controllers/task.controller');

router.use('/tasks', authenticateUserToken);

router.post('/tasks', checkAccessAndPermission('tasks', 'add'), taskCtrl.addTaskAsync);
router.get('/tasks', checkAccessAndPermission('tasks', 'view'), taskCtrl.getListAsync);
router.get('/tasks/:ID', checkAccessAndPermission('tasks', 'view'), taskCtrl.getTaskDetailsAsync);
router.put('/tasks/:ID', checkAccessAndPermission('tasks', 'edit'), taskCtrl.updateTaskAsync);
router.patch('/tasks/:ID/status', checkAccessAndPermission('tasks', 'edit'), taskCtrl.updateTaskStatusAsync);
router.delete('/tasks/:ID', checkAccessAndPermission('tasks', 'delete'), taskCtrl.deleteTaskAsync);

module.exports = router;
