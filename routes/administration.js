const express = require('express');
const router  = express.Router();
const db      = require('../db/administration-db');

/** Helper for DB errors */
const dbErr = (res, err) => {
  console.error(err);
  return res.status(500).json({ error: 'Database error', details: err.message });
};

/** Map DB row to user object */
const parseUser = (row) => ({
  id: row.id,
  username: row.username,
  password: row.password,
  role: row.role,
  status: row.status,
  createdBy: row.created_by,
  createdTimestamp: row.created_timestamp,
  modifiedBy: row.modified_by,
  modifiedTimestamp: row.modified_timestamp,
  modifiedCount: row.modified_count,
  approvedBy: row.approved_by,
  approvedTimestamp: row.approved_timestamp,
  authStatus: row.auth_status
});

// ── GET /api/administration/users ─────────────────────────────────────────────
router.get('/users', (req, res) => {
  db.all('SELECT * FROM users ORDER BY username ASC', [], (err, rows) => {
    if (err) return dbErr(res, err);
    res.json((rows || []).map(parseUser));
  });
});

// ── PUT /api/administration/users/:id ─────────────────────────────────────────
router.put('/users/:id', (req, res) => {
  const u = req.body;
  const sql = `
    INSERT INTO users (
      id, username, password, role, status,
      created_by, created_timestamp, modified_by, modified_timestamp, modified_count,
      approved_by, approved_timestamp, auth_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      username = excluded.username,
      password = excluded.password,
      role = excluded.role,
      status = excluded.status,
      modified_by = excluded.modified_by,
      modified_timestamp = excluded.modified_timestamp,
      modified_count = excluded.modified_count,
      approved_by = excluded.approved_by,
      approved_timestamp = excluded.approved_timestamp,
      auth_status = excluded.auth_status
  `;

  const params = [
    u.id, u.username, u.password, u.role, u.status || 'ACTIVE',
    u.createdBy, u.createdTimestamp, u.modifiedBy, u.modifiedTimestamp, u.modifiedCount || 0,
    u.approvedBy, u.approvedTimestamp, u.authStatus
  ];

  db.run(sql, params, function(err) {
    if (err) return dbErr(res, err);
    res.json({ success: true, id: u.id });
  });
});

// ── DELETE /api/administration/users/:id ──────────────────────────────────────
router.delete('/users/:id', (req, res) => {
  db.run('DELETE FROM users WHERE id = ?', [req.params.id], function(err) {
    if (err) return dbErr(res, err);
    res.json({ success: true });
  });
});

module.exports = router;
