const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { recordAuditEvent } = require('../security/auditChain');

/**
 * Create a new exam.
 */
function createExam({ title, description, mode, duration_minutes, scheduled_at, total_marks, passing_marks, instructions }, userId) {
  const db = getDb();
  const id = uuidv4();

  db.prepare(`
    INSERT INTO exams (id, title, description, mode, duration_minutes, scheduled_at, total_marks, passing_marks, instructions, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, title, description || null, mode || 'ONLINE', duration_minutes || 180, scheduled_at || null, total_marks || 0, passing_marks || 0, instructions || null, userId);

  recordAuditEvent({
    exam_id: id,
    actor_id: userId,
    event_type: 'EXAM_CREATED',
    metadata: { title, mode: mode || 'ONLINE' }
  });

  return getExamById(id);
}

/**
 * Get all exams with optional filters.
 */
function listExams({ status, mode, limit = 50, offset = 0 } = {}) {
  const db = getDb();
  let query = 'SELECT * FROM exams WHERE 1=1';
  const params = [];

  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }
  if (mode) {
    query += ' AND mode = ?';
    params.push(mode);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return db.prepare(query).all(...params);
}

/**
 * Get exam by ID.
 */
function getExamById(id) {
  const db = getDb();
  return db.prepare('SELECT * FROM exams WHERE id = ?').get(id);
}

/**
 * Update exam status to PUBLISHED.
 */
function publishExam(id, userId) {
  const db = getDb();
  const exam = getExamById(id);
  if (!exam) return null;

  if (exam.status !== 'DRAFT') {
    throw Object.assign(new Error('Exam can only be published from DRAFT status'), { statusCode: 400, code: 'INVALID_STATE' });
  }

  // Verify exam has questions
  const questionCount = db.prepare('SELECT COUNT(*) as count FROM questions WHERE exam_id = ?').get(id).count;
  if (questionCount === 0) {
    throw Object.assign(new Error('Cannot publish exam with no questions'), { statusCode: 400, code: 'NO_QUESTIONS' });
  }

  db.prepare("UPDATE exams SET status = 'PUBLISHED', updated_at = datetime('now') WHERE id = ?").run(id);

  recordAuditEvent({
    exam_id: id,
    actor_id: userId,
    event_type: 'EXAM_PUBLISHED',
    metadata: { questionCount }
  });

  return getExamById(id);
}

/**
 * Start an exam (set to ACTIVE).
 */
function startExam(id, userId) {
  const db = getDb();
  const exam = getExamById(id);
  if (!exam) return null;

  if (exam.status !== 'PUBLISHED') {
    throw Object.assign(new Error('Exam can only be started from PUBLISHED status'), { statusCode: 400, code: 'INVALID_STATE' });
  }

  db.prepare("UPDATE exams SET status = 'ACTIVE', updated_at = datetime('now') WHERE id = ?").run(id);

  recordAuditEvent({
    exam_id: id,
    actor_id: userId,
    event_type: 'EXAM_STARTED',
    metadata: {}
  });

  return getExamById(id);
}

/**
 * Complete an exam.
 */
function completeExam(id, userId) {
  const db = getDb();
  const exam = getExamById(id);
  if (!exam) return null;

  db.prepare("UPDATE exams SET status = 'COMPLETED', updated_at = datetime('now') WHERE id = ?").run(id);

  recordAuditEvent({
    exam_id: id,
    actor_id: userId,
    event_type: 'EXAM_COMPLETED',
    metadata: {}
  });

  return getExamById(id);
}

module.exports = { createExam, listExams, getExamById, publishExam, startExam, completeExam };
