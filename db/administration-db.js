const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'administration.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('Error opening administration database:', err.message);
  else console.log('Connected to administration SQLite database.');
});

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      status TEXT DEFAULT 'ACTIVE',
      
      -- standard audit fields
      created_by TEXT,
      created_timestamp TEXT,
      modified_by TEXT,
      modified_timestamp TEXT,
      modified_count INTEGER DEFAULT 0,
      approved_by TEXT,
      approved_timestamp TEXT,
      auth_status TEXT
    )
  `);

  // Insert seed users if table is empty
  db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
    if (!err && row.count === 0) {
      const now = new Date().toISOString();
      const users = [
        ['U1', 'demo', 'demo123', 'administrator', 'ACTIVE', 'system', now, 0, 'A'],
        ['U2', 'demo2', 'demo123', 'administrator', 'ACTIVE', 'system', now, 0, 'A']
      ];
      
      const stmt = db.prepare(`
        INSERT INTO users (id, username, password, role, status, created_by, created_timestamp, modified_count, auth_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      users.forEach(u => stmt.run(u));
      stmt.finalize();
      console.log('Seed users inserted into administration database.');
    }
  });
});

module.exports = db;
