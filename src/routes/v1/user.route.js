const router = require('express').Router();

const { authenticateUserToken } = require('@/middleware');

const userCtrl = require('@/controllers/user.controller');

router.use('/users', authenticateUserToken);

router.get('/users', userCtrl.getUserProfileAsync);
router.put('/users', userCtrl.updateUserProfileAsync);

module.exports = router;
