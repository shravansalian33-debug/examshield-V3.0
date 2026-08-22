const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

let db = null;

/**
 * Get or create the database singleton.
 * Uses WAL mode for better concurrent read performance.
 */
function getDb() {
  if (db) return db;

  const dbPath = process.env.DB_PATH || './data/examshield.db';
  const absolutePath = path.resolve(dbPath);

  // Ensure data directory exists
  const dir = path.dirname(absolutePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(absolutePath);

  // Performance pragmas
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');

  return db;
}

/**
 * Initialize database schema from schema.sql
 */
function initializeSchema() {
  const database = getDb();
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  database.exec(schema);
  console.log('[DB] Schema initialized');
  return database;
}

/**
 * Close database connection
 */
function closeDb() {
  if (db) {
    db.close();
    db = null;
    console.log('[DB] Connection closed');
  }
}

module.exports = { getDb, initializeSchema, closeDb };
