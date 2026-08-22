require('dotenv').config();

const { createApp } = require('./app');
const { initializeSchema, closeDb } = require('./database/db');

const PORT = process.env.PORT || 3000;

// Initialize database
initializeSchema();

// Create and start server
const app = createApp();
const server = app.listen(PORT, () => {
  console.log(`\n  ╔══════════════════════════════════════════╗`);
  console.log(`  ║   ExamShield API Server                  ║`);
  console.log(`  ║   Running on http://localhost:${PORT}       ║`);
  console.log(`  ║   Health:    http://localhost:${PORT}/api/health ║`);
  console.log(`  ╚══════════════════════════════════════════╝\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[SERVER] SIGTERM received. Shutting down...');
  server.close(() => {
    closeDb();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('[SERVER] SIGINT received. Shutting down...');
  server.close(() => {
    closeDb();
    process.exit(0);
  });
});
