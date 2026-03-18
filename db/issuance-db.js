const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, 'issuance.db'), (err) => {
  if (err) console.error('Failed to connect to issuance.db:', err.message);
  else     console.log('Connected to issuance SQLite database.');
});

db.serialize(() => {
  db.run('PRAGMA journal_mode = WAL;');
  db.run('PRAGMA foreign_keys = ON;');

  db.run(`
    CREATE TABLE IF NOT EXISTS upload_files (
      id                 TEXT PRIMARY KEY,
      file_name          TEXT NOT NULL,
      upload_date        TEXT NOT NULL,
      file_status        TEXT NOT NULL DEFAULT 'New',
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

  db.run(`
    CREATE TABLE IF NOT EXISTS issuance_records (
      id                 TEXT PRIMARY KEY,
      file_id            TEXT REFERENCES upload_files(id) ON DELETE CASCADE,
      date               TEXT,
      serial_number      TEXT,
      account_number     TEXT,
      beneficiary        TEXT,
      amount             REAL,
      record_status      TEXT DEFAULT 'NEW',
      previous_status    TEXT,
      history_list       TEXT DEFAULT '[]',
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

  db.run(`CREATE INDEX IF NOT EXISTS idx_records_file_id ON issuance_records(file_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_records_status  ON issuance_records(record_status)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_files_status    ON upload_files(file_status)`);
});

module.exports = db;
