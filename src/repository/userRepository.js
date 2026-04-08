const pool = require('../config/db').promise();

class UserRepository {
  async findByEmail(email) {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0];
  }

  async findById(id) {
    const [rows] = await pool.query('SELECT id, name, email, role, provider, profile_pic, created_at FROM users WHERE id = ?', [id]);
    return rows[0];
  }

  async createUser(userData) {
    const { name, email, password, role, provider, profile_pic } = userData;
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role, provider, profile_pic, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, email, password, role || 'free', provider || 'local', profile_pic || null, Math.floor(new Date().getTime() / 1000)]
    );
    return result.insertId;
  }

  async updateUser(id, updateData) {
    const fields = Object.keys(updateData).map(key => `${key} = ?`).join(', ');
    const values = Object.values(updateData);
    values.push(id);

    const [result] = await pool.query(`UPDATE users SET ${fields} WHERE id = ?`, values);
    return result.affectedRows > 0;
  }
}

module.exports = new UserRepository();
