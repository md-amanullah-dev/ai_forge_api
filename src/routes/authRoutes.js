const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.post('/auth/signup', (req, res) => authController.signup(req, res));
router.post('/auth/login', (req, res) => authController.login(req, res));
router.post('/auth/google', (req, res) => authController.googleAuth(req, res));

module.exports = router;
