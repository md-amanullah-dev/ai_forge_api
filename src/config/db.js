const mysql = require('mysql2');

const ENV = require('./env');

const pool = mysql.createPool({
  host: ENV.DATABASE.HOST,
  user: ENV.DATABASE.USER,
  database: ENV.DATABASE.DATABASE,
  password: ENV.DATABASE.PASSWORD,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

module.exports = pool;
