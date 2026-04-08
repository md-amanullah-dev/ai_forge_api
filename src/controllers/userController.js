const userRepository = require('../repository/userRepository');

class UserController {
  async getMe(req, res) {
    try {
      const user = await userRepository.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      res.status(200).json({ success: true, data: user });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateProfile(req, res) {
    try {
      const { name, profile_pic } = req.body;
      const updateData = {};
      if (name) updateData.name = name;
      if (profile_pic) updateData.profile_pic = profile_pic;

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ success: false, message: 'No fields provided for update' });
      }

      await userRepository.updateUser(req.user.id, updateData);
      const updatedUser = await userRepository.findById(req.user.id);
      
      res.status(200).json({ success: true, message: 'Profile updated successfully', data: updatedUser });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

module.exports = new UserController();
