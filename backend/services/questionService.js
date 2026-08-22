const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { recordAuditEvent } = require('../security/auditChain');
const { encryptQuestion } = require('./encryptionService');

/**
 * Add questions to an exam (batch or single).
 * Central admins can only add questions for their assigned subject.
 * Questions are encrypted with the uploader's password for tamper evidence.
 */
function addQuestions(examId, questions, userId, { subject, encryptionPassword } = {}) {
  const db = getDb();

  // Verify exam exists and is in DRAFT
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) return null;
  if (exam.status !== 'DRAFT') {
    throw Object.assign(new Error('Questions can only be added to DRAFT exams'), { statusCode: 400, code: 'INVALID_STATE' });
  }

  const insert = db.prepare(`
    INSERT INTO questions (id, exam_id, type, content, options, correct_answer, marks, negative_marks, order_index, subject, uploaded_by, encrypted_content, encryption_key_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Get current max order_index
  const maxOrder = db.prepare('SELECT COALESCE(MAX(order_index), 0) as max_order FROM questions WHERE exam_id = ?').get(examId).max_order;

  const insertMany = db.transaction((items) => {
    const created = [];
    items.forEach((q, i) => {
      const id = uuidv4();
      const orderIndex = q.order_index ?? (maxOrder + i + 1);
      const questionSubject = q.subject || subject || null;

      // Encrypt the question content if a password is provided
      let encryptedContent = null;
      let encryptionKeyHash = null;
      if (encryptionPassword) {
        const result = encryptQuestion(q.content, encryptionPassword);
        encryptedContent = result.encrypted;
        encryptionKeyHash = result.keyHash;
      }

      insert.run(
        id, examId, q.type || 'MCQ', q.content,
        q.options ? JSON.stringify(q.options) : null,
        q.correct_answer || null,
        q.marks || 1, q.negative_marks || 0, orderIndex,
        questionSubject, userId,
        encryptedContent, encryptionKeyHash
      );
      created.push({
        id, exam_id: examId, type: q.type || 'MCQ',
        content: q.content, order_index: orderIndex,
        subject: questionSubject, uploaded_by: userId
      });
    });
    return created;
  });

  const created = insertMany(Array.isArray(questions) ? questions : [questions]);

  // Update total marks
  const totalMarks = db.prepare('SELECT COALESCE(SUM(marks), 0) as total FROM questions WHERE exam_id = ?').get(examId).total;
  db.prepare("UPDATE exams SET total_marks = ?, updated_at = datetime('now') WHERE id = ?").run(totalMarks, examId);

  recordAuditEvent({
    exam_id: examId,
    actor_id: userId,
    event_type: 'QUESTIONS_ADDED',
    metadata: { count: created.length, totalMarks, subject: subject || 'mixed' }
  });

  return created;
}

/**
 * Get questions for an exam.
 * - Admin: sees all questions from all subjects
 * - Central admin: sees only their own subject's questions
 * - Candidate: hides correct_answer, sees only allocated paper order
 */
function getQuestions(examId, { includeAnswers = false, subjectFilter = null, uploadedByFilter = null } = {}) {
  const db = getDb();

  let query = 'SELECT * FROM questions WHERE exam_id = ?';
  const params = [examId];

  if (subjectFilter) {
    query += ' AND subject = ?';
    params.push(subjectFilter);
  }

  if (uploadedByFilter) {
    query += ' AND uploaded_by = ?';
    params.push(uploadedByFilter);
  }

  query += ' ORDER BY order_index ASC';

  const questions = db.prepare(query).all(...params);

  return questions.map(q => {
    const parsed = {
      ...q,
      options: q.options ? JSON.parse(q.options) : null
    };
    if (!includeAnswers) {
      delete parsed.correct_answer;
    }
    // Don't expose encrypted content or key hash to frontend
    delete parsed.encrypted_content;
    delete parsed.encryption_key_hash;
    return parsed;
  });
}

/**
 * Get distinct subjects that have questions for an exam.
 */
function getExamSubjects(examId) {
  const db = getDb();
  const rows = db.prepare('SELECT DISTINCT subject, COUNT(*) as count FROM questions WHERE exam_id = ? AND subject IS NOT NULL GROUP BY subject').all(examId);
  return rows;
}

module.exports = { addQuestions, getQuestions, getExamSubjects };
