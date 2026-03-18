const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, 'stop-payments.db'), (err) => {
  if (err) console.error('Failed to connect to stop-payments.db:', err.message);
  else     console.log('Connected to stop-payments SQLite database.');
});

db.serialize(() => {
  db.run('PRAGMA journal_mode = WAL;');

  db.run(`
    CREATE TABLE IF NOT EXISTS stop_payments (
      id                 TEXT PRIMARY KEY,
      account_number     TEXT NOT NULL,
      serial_number      TEXT NOT NULL,
      date               TEXT NOT NULL,
      amount             REAL NOT NULL,
      reason             TEXT NOT NULL,
      status             TEXT NOT NULL DEFAULT 'ACTIVE',
      created_by         TEXT,
      created_timestamp  TEXT,
      modified_by        TEXT,
      modified_timestamp TEXT,
      modified_count     INTEGER DEFAULT 0,
      approved_by        TEXT,
      approved_timestamp TEXT,
      auth_status        TEXT DEFAULT NULL
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_stop_account ON stop_payments(account_number)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_stop_serial  ON stop_payments(serial_number)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_stop_status  ON stop_payments(status)`);
});

module.exports = db;
