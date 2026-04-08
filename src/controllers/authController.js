const authService = require('../services/authService');

class AuthController {
  async signup(req, res) {
    try {
      const { name, email, password } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
      }

      const result = await authService.signup({ name, email, password });
      res.status(201).json({ success: true, message: 'User registered successfully', data: result });
    } catch (error) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email and password are required' });
      }

      const result = await authService.login(email, password);
      res.status(200).json({ success: true, message: 'Login successful', data: result });
    } catch (error) {
      res.status(401).json({ success: false, message: error.message });
    }
  }

  async googleAuth(req, res) {
    try {
      const { profile } = req.body; // Expecting profile data from NextAuth callback
      if (!profile) {
        return res.status(400).json({ success: false, message: 'Profile data is required' });
      }

      const result = await authService.handleGoogleLogin(profile);
      res.status(200).json({ success: true, message: 'Google Auth successful', data: result });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

module.exports = new AuthController();
