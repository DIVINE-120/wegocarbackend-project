const mysql = require('mysql2');

const db = mysql.createPool({
  host: '127.0.0.1', // Use IP, not localhost
  user: 'root',      // your DB user
  password: 'user123', // your DB password
  database: 'wegocar_db',
  port: 3306
});

db.getConnection((err, connection) => {
  if (err) {
    console.error('❌ Database connection failed:', err);
  } else {
    console.log('✅ Connected to MySQL database.');
    connection.release();
  }
});

module.exports = db;
