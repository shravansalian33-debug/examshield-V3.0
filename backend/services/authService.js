const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');

const SALT_ROUNDS = 10;

/**
 * Register a new user.
 * For central_admin role, `subject` is required (e.g., 'Physics', 'Chemistry').
 */
function createUser({ username, email, password, role, full_name, subject }) {
  const db = getDb();
  const id = uuidv4();
  const password_hash = bcrypt.hashSync(password, SALT_ROUNDS);

  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, role, full_name, subject)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, username, email, password_hash, role, full_name || null, subject || null);

  return { id, username, email, role, full_name, subject: subject || null };
}

/**
 * Authenticate user and return JWT token.
 * JWT payload includes subject for central_admin role filtering.
 */
function login(username, password) {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);

  if (!user) {
    return { success: false, message: 'Invalid credentials' };
  }

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) {
    return { success: false, message: 'Invalid credentials' };
  }

  const tokenPayload = { userId: user.id, role: user.role };
  if (user.role === 'central_admin' && user.subject) {
    tokenPayload.subject = user.subject;
  }

  const token = jwt.sign(
    tokenPayload,
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );

  return {
    success: true,
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      subject: user.subject || null
    }
  };
}

/**
 * Get user profile by ID.
 */
function getUserById(userId) {
  const db = getDb();
  return db.prepare('SELECT id, username, email, role, full_name, subject, created_at FROM users WHERE id = ?').get(userId);
}

module.exports = { createUser, login, getUserById };
