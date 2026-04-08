const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userRepository = require('../repository/userRepository');
const ENV = require('../config/env');

class AuthService {
  async signup(userData) {
    const existingUser = await userRepository.findByEmail(userData.email);
    if (existingUser) {
      throw new Error('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(userData.password, 10);
    const userId = await userRepository.createUser({
      ...userData,
      password: hashedPassword,
      provider: 'local'
    });

    return { userId };
  }

  async login(email, password) {
    const user = await userRepository.findByEmail(email);
    if (!user || user.provider !== 'local') {
      throw new Error('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new Error('Invalid credentials');
    }

    const token = this.generateToken(user);
    return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
  }

  async handleGoogleLogin(profile) {
    const { name, email, image } = profile;
    let user = await userRepository.findByEmail(email);

    if (!user) {
      const userId = await userRepository.createUser({
        name,
        email,
        password: null,
        provider: 'google',
        profile_pic: image,
        role: 'free'
      });
      user = await userRepository.findById(userId);
    }

    const token = this.generateToken(user);
    return { token, user };
  }

  generateToken(user) {
    return jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      ENV.JWT.SECRET_KEY,
      { expiresIn: '24h' }
    );
  }
}

module.exports = new AuthService();
