const express = require('express');
const cors    = require('cors');

const app = express();

app.use(cors({ origin: 'http://localhost:4200' }));
app.use(express.json({ limit: '10mb' }));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/issuance', require('./routes/issuance'));
app.use('/api/stop-payments', require('./routes/stop-payments'));
app.use('/api/administration', require('./routes/administration'));

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// 404 handler
app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`CCD Backend running on http://localhost:${PORT}`);
  console.log(`  Issuance API      → /api/issuance/files`);
  console.log(`  Stop Payments API → /api/stop-payments`);
});
