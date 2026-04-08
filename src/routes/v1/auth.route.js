const router = require('express').Router();

const { authenticateUserToken, authenticateTemporaryToken } = require('@/middleware');

const authCtrl = require('@/controllers/auth.controller');

router.post('/auth/login', authCtrl.loginAsync);
router.post('/auth/logout', authenticateUserToken, authCtrl.logoutAsync);
router.get('/auth/profile', authenticateUserToken, authCtrl.getUserProfileAsync);
router.post('/auth/otp/send', authCtrl.sendOTPAsync);
router.post('/auth/otp/verify', authenticateTemporaryToken, authCtrl.verifyOTPAsync);

module.exports = router;
