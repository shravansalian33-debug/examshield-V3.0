const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { recordAuditEvent } = require('../security/auditChain');

/**
 * Add questions to an exam (batch or single).
 */
function addQuestions(examId, questions, userId) {
  const db = getDb();

  // Verify exam exists and is in DRAFT
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) return null;
  if (exam.status !== 'DRAFT') {
    throw Object.assign(new Error('Questions can only be added to DRAFT exams'), { statusCode: 400, code: 'INVALID_STATE' });
  }

  const insert = db.prepare(`
    INSERT INTO questions (id, exam_id, type, content, options, correct_answer, marks, negative_marks, order_index)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Get current max order_index
  const maxOrder = db.prepare('SELECT COALESCE(MAX(order_index), 0) as max_order FROM questions WHERE exam_id = ?').get(examId).max_order;

  const insertMany = db.transaction((items) => {
    const created = [];
    items.forEach((q, i) => {
      const id = uuidv4();
      const orderIndex = q.order_index ?? (maxOrder + i + 1);
      insert.run(
        id, examId, q.type || 'MCQ', q.content,
        q.options ? JSON.stringify(q.options) : null,
        q.correct_answer || null,
        q.marks || 1, q.negative_marks || 0, orderIndex
      );
      created.push({ id, exam_id: examId, type: q.type || 'MCQ', content: q.content, order_index: orderIndex });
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
    metadata: { count: created.length, totalMarks }
  });

  return created;
}

/**
 * Get questions for an exam.
 * For candidates: hides correct_answer.
 */
function getQuestions(examId, includeAnswers = false) {
  const db = getDb();
  const questions = db.prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC').all(examId);

  return questions.map(q => {
    const parsed = {
      ...q,
      options: q.options ? JSON.parse(q.options) : null
    };
    if (!includeAnswers) {
      delete parsed.correct_answer;
    }
    return parsed;
  });
}

module.exports = { addQuestions, getQuestions };
