const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authMiddleware, roleMiddleware } = require('../middleware/authMiddleware');

router.get('/users/me', authMiddleware, (req, res) => userController.getMe(req, res));
router.put('/users/profile', authMiddleware, (req, res) => userController.updateProfile(req, res));

// Role-protected routes
router.get('/users/pro-dashboard', authMiddleware, roleMiddleware(['pro', 'admin']), (req, res) => {
  res.status(200).json({ success: true, message: 'Welcome to the Pro Dashboard' });
});
router.get('/users/admin-dashboard', authMiddleware, roleMiddleware(['admin']), (req, res) => {
  res.status(200).json({ success: true, message: 'Welcome to the Admin Dashboard' });
});

module.exports = router;
