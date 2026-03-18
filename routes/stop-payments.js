const express = require('express');
const router  = express.Router();
const db      = require('../db/stop-payments-db');

// ── Helpers ───────────────────────────────────────────────────────────────────

const dbErr = (res, err) => res.status(500).json({ error: err.message });

function parseRow(r) {
  if (!r) return null;
  return {
    id:            r.id,
    accountNumber: r.account_number,
    serialNumber:  r.serial_number,
    date:          r.date,
    amount:        r.amount,
    reason:        r.reason,
    status:        r.status,
    createdBy:         r.created_by,
    createdTimestamp:  r.created_timestamp,
    modifiedBy:        r.modified_by,
    modifiedTimestamp: r.modified_timestamp,
    modifiedCount:     r.modified_count ?? 0,
    approvedBy:        r.approved_by,
    approvedTimestamp: r.approved_timestamp,
    authStatus:        r.auth_status,
  };
}

// ── GET /api/stop-payments  (?accountNumber= &/or ?serialNumber= &/or ?status=)
router.get('/', (req, res) => {
  const { accountNumber, serialNumber, status } = req.query;
  const conditions = [];
  const params     = [];

  if (accountNumber) { conditions.push('account_number LIKE ?'); params.push(`%${accountNumber}%`); }
  if (serialNumber)  { conditions.push('serial_number LIKE ?');  params.push(`%${serialNumber}%`); }
  if (status)        { conditions.push('status = ?');            params.push(status); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  db.all(`SELECT * FROM stop_payments ${where} ORDER BY created_timestamp DESC`, params, (err, rows) => {
    if (err) return dbErr(res, err);
    res.json((rows || []).map(parseRow));
  });
});

// ── GET /api/stop-payments/:id
router.get('/:id', (req, res) => {
  db.get('SELECT * FROM stop_payments WHERE id = ?', [req.params.id], (err, row) => {
    if (err)   return dbErr(res, err);
    if (!row)  return res.status(404).json({ error: 'Stop payment not found' });
    res.json(parseRow(row));
  });
});

// ── POST /api/stop-payments
router.post('/', (req, res) => {
  const r = req.body;
  if (!r.id || !r.accountNumber || !r.serialNumber || !r.date || r.amount == null || !r.reason)
    return res.status(400).json({ error: 'id, accountNumber, serialNumber, date, amount, and reason are required' });

  const sql = `
    INSERT INTO stop_payments (
      id, account_number, serial_number, date, amount, reason, status,
      created_by, created_timestamp,
      modified_by, modified_timestamp, modified_count,
      approved_by, approved_timestamp, auth_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.run(sql, [
    r.id, r.accountNumber, r.serialNumber, r.date, r.amount, r.reason, r.status || 'ACTIVE',
    r.createdBy || null, r.createdTimestamp || new Date().toISOString(),
    null, null, 0,
    r.approvedBy || null, r.approvedTimestamp || null, r.authStatus || null,
  ], (err) => {
    if (err) return dbErr(res, err);
    db.get('SELECT * FROM stop_payments WHERE id = ?', [r.id], (err2, row) => {
      if (err2) return dbErr(res, err2);
      res.status(201).json(parseRow(row));
    });
  });
});

// ── PUT /api/stop-payments/:id – upsert (auto-increments modified_count)
router.put('/:id', (req, res) => {
  const r   = req.body;
  const sql = `
    INSERT OR REPLACE INTO stop_payments (
      id, account_number, serial_number, date, amount, reason, status,
      created_by, created_timestamp,
      modified_by, modified_timestamp, modified_count,
      approved_by, approved_timestamp, auth_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.run(sql, [
    req.params.id, r.accountNumber, r.serialNumber, r.date, r.amount, r.reason, r.status || 'ACTIVE',
    r.createdBy || null, r.createdTimestamp || null,
    r.modifiedBy || null, new Date().toISOString(), (r.modifiedCount ?? 0) + 1,
    r.approvedBy || null, r.approvedTimestamp || null, r.authStatus || null,
  ], (err) => {
    if (err) return dbErr(res, err);
    db.get('SELECT * FROM stop_payments WHERE id = ?', [req.params.id], (err2, row) => {
      if (err2) return dbErr(res, err2);
      res.json(parseRow(row));
    });
  });
});

// ── DELETE /api/stop-payments/:id
router.delete('/:id', (req, res) => {
  db.run('DELETE FROM stop_payments WHERE id = ?', [req.params.id], (err) => {
    if (err) return dbErr(res, err);
    res.json({ success: true });
  });
});

module.exports = router;
