const express = require('express');
const router  = express.Router();
const db      = require('../db/issuance-db');

// ── Helpers ───────────────────────────────────────────────────────────────────

const dbErr = (res, err) => res.status(500).json({ error: err.message });

function parseRecord(r) {
  if (!r) return null;
  return {
    id:             r.id,
    fileId:         r.file_id,
    date:           r.date,
    serialNumber:   r.serial_number,
    accountNumber:  r.account_number,
    beneficiary:    r.beneficiary,
    amount:         r.amount,
    recordStatus:   r.record_status,
    previousStatus: r.previous_status,
    historyList:    r.history_list ? JSON.parse(r.history_list) : [],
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

function parseFile(f) {
  if (!f) return null;
  return {
    id:           f.id,
    fileName:     f.file_name,
    uploadDate:   f.upload_date,
    fileStatus:   f.file_status,
    createdBy:         f.created_by,
    createdTimestamp:  f.created_timestamp,
    modifiedBy:        f.modified_by,
    modifiedTimestamp: f.modified_timestamp,
    modifiedCount:     f.modified_count ?? 0,
    approvedBy:        f.approved_by,
    approvedTimestamp: f.approved_timestamp,
    authStatus:        f.auth_status,
  };
}

// ── GET /api/issuance/files – all files, each with their records ───────────────
router.get('/files', (req, res) => {
  db.all('SELECT * FROM upload_files ORDER BY upload_date DESC', [], (err, files) => {
    if (err) return dbErr(res, err);
    if (!files?.length) return res.json([]);

    const result  = files.map(parseFile);
    let   pending = result.length;

    result.forEach((file) => {
      db.all(
        'SELECT * FROM issuance_records WHERE file_id = ? ORDER BY created_timestamp ASC',
        [file.id],
        (err2, rows) => {
          file.records = err2 ? [] : (rows || []).map(parseRecord);
          if (--pending === 0) res.json(result);
        }
      );
    });
  });
});

// ── POST /api/issuance/files – bulk insert file + records ─────────────────────
router.post('/files', (req, res) => {
  const { id, fileName, uploadDate, fileStatus, records = [], createdBy, createdTimestamp } = req.body;
  if (!id || !fileName) return res.status(400).json({ error: 'id and fileName are required' });

  const recordSql = `
    INSERT INTO issuance_records (
      id, file_id, date, serial_number, account_number, beneficiary, amount,
      record_status, previous_status, history_list,
      created_by, created_timestamp,
      modified_by, modified_timestamp, modified_count,
      approved_by, approved_timestamp, auth_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    db.run(
      `INSERT INTO upload_files (id, file_name, upload_date, file_status, created_by, created_timestamp)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, fileName, uploadDate, fileStatus || 'New',
       createdBy || null, createdTimestamp || new Date().toISOString()],
      (err) => { if (err) { db.run('ROLLBACK'); return dbErr(res, err); } }
    );

    records.forEach(r =>
      db.run(recordSql, [
        r.id, id, r.date, r.serialNumber, r.accountNumber, r.beneficiary, r.amount,
        r.recordStatus || 'NEW', r.previousStatus || null, JSON.stringify(r.historyList || []),
        r.createdBy || null, r.createdTimestamp || null,
        r.modifiedBy || null, r.modifiedTimestamp || null, r.modifiedCount ?? 0,
        r.approvedBy || null, r.approvedTimestamp || null, r.authStatus || null,
      ])
    );

    db.run('COMMIT', (err) => {
      if (err) { db.run('ROLLBACK'); return dbErr(res, err); }
      res.status(201).json({ id, fileName, uploadDate, fileStatus: fileStatus || 'New', records });
    });
  });
});

// ── DELETE /api/issuance/files/:id – CASCADE removes records automatically ────
router.delete('/files/:id', (req, res) => {
  db.run('DELETE FROM upload_files WHERE id = ?', [req.params.id], (err) => {
    if (err) return dbErr(res, err);
    res.json({ success: true });
  });
});

// ── GET /api/issuance/records  (?orphaned=true returns only records with no file_id)
router.get('/records', (req, res) => {
  const sql = req.query.orphaned === 'true'
    ? 'SELECT * FROM issuance_records WHERE file_id IS NULL ORDER BY created_timestamp DESC'
    : 'SELECT * FROM issuance_records ORDER BY created_timestamp DESC';

  db.all(sql, [], (err, rows) => {
    if (err) return dbErr(res, err);
    res.json((rows || []).map(parseRecord));
  });
});

router.put('/records/:id', (req, res) => {
  const r   = req.body;
  const sql = `
    INSERT OR REPLACE INTO issuance_records (
      id, file_id, date, serial_number, account_number, beneficiary, amount,
      record_status, previous_status, history_list,
      created_by, created_timestamp,
      modified_by, modified_timestamp, modified_count,
      approved_by, approved_timestamp, auth_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  db.run(sql, [
    req.params.id, r.fileId || null,
    r.date, r.serialNumber, r.accountNumber, r.beneficiary, r.amount,
    r.recordStatus, r.previousStatus || null, JSON.stringify(r.historyList || []),
    r.createdBy || null, r.createdTimestamp || null,
    r.modifiedBy || null, r.modifiedTimestamp || null, r.modifiedCount ?? 0,
    r.approvedBy || null, r.approvedTimestamp || null, r.authStatus || null,
  ], (err) => {
    if (err) return dbErr(res, err);
    db.get('SELECT * FROM issuance_records WHERE id = ?', [req.params.id], (err2, row) => {
      if (err2) return dbErr(res, err2);
      res.json(parseRecord(row));
    });
  });
});

// ── DELETE /api/issuance/records/:id ─────────────────────────────────────────
router.delete('/records/:id', (req, res) => {
  db.run('DELETE FROM issuance_records WHERE id = ?', [req.params.id], (err) => {
    if (err) return dbErr(res, err);
    res.json({ success: true });
  });
});

module.exports = router;
