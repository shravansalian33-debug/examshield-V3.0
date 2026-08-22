const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { generateBarcode } = require('../security/paperSecurity');
const { recordAuditEvent } = require('../security/auditChain');

/**
 * Submit an answer for online exam (per question).
 */
function submitAnswer({ candidate_id, exam_id, question_id, answer, time_taken_seconds }) {
  const db = getDb();
  const id = uuidv4();

  // Upsert: if candidate already answered this question, update
  const existing = db.prepare(
    'SELECT id FROM answer_submissions WHERE candidate_id = ? AND exam_id = ? AND question_id = ?'
  ).get(candidate_id, exam_id, question_id);

  if (existing) {
    db.prepare(`
      UPDATE answer_submissions
      SET answer = ?, time_taken_seconds = ?, submitted_at = datetime('now')
      WHERE id = ?
    `).run(answer, time_taken_seconds || null, existing.id);
    return { id: existing.id, updated: true };
  }

  db.prepare(`
    INSERT INTO answer_submissions (id, candidate_id, exam_id, question_id, answer, time_taken_seconds)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, candidate_id, exam_id, question_id, answer, time_taken_seconds || null);

  return { id, updated: false };
}

/**
 * Bulk submit all answers for an exam (final submission).
 */
function submitExam(candidateId, examId, answers, userId) {
  const db = getDb();

  const submitMany = db.transaction((items) => {
    for (const ans of items) {
      submitAnswer({
        candidate_id: candidateId,
        exam_id: examId,
        question_id: ans.question_id,
        answer: ans.answer,
        time_taken_seconds: ans.time_taken_seconds
      });
    }
  });

  submitMany(answers);

  recordAuditEvent({
    exam_id: examId,
    actor_id: userId,
    event_type: 'EXAM_SUBMITTED',
    metadata: { candidate_id: candidateId, answer_count: answers.length }
  });

  return { candidate_id: candidateId, exam_id: examId, submitted: answers.length };
}

/**
 * Get all submissions for a candidate in an exam.
 */
function getSubmissions(candidateId, examId) {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM answer_submissions WHERE candidate_id = ? AND exam_id = ? ORDER BY submitted_at ASC'
  ).all(candidateId, examId);
}

/**
 * Register a physical answer sheet (offline/hybrid exams).
 */
function registerAnswerSheet({ candidate_id, exam_id, paper_instance_id, metadata }, userId) {
  const db = getDb();
  const id = uuidv4();
  const barcode = generateBarcode();

  db.prepare(`
    INSERT INTO answer_sheets (id, candidate_id, exam_id, paper_instance_id, barcode, metadata)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, candidate_id || null, exam_id, paper_instance_id || null, barcode, metadata ? JSON.stringify(metadata) : null);

  recordAuditEvent({
    exam_id,
    actor_id: userId,
    event_type: 'ANSWERSHEET_REGISTERED',
    metadata: { answer_sheet_id: id, barcode, candidate_id }
  });

  return { id, barcode, status: 'REGISTERED' };
}

/**
 * Record a scan/upload of an answer sheet.
 */
function scanAnswerSheet(answerSheetId, { scan_url, verified_by }, userId) {
  const db = getDb();
  const sheet = db.prepare('SELECT * FROM answer_sheets WHERE id = ?').get(answerSheetId);
  if (!sheet) return null;

  db.prepare(`
    UPDATE answer_sheets
    SET status = 'SCANNED', scanned_at = datetime('now'), scan_url = ?, verified_by = ?
    WHERE id = ?
  `).run(scan_url || null, verified_by || null, answerSheetId);

  recordAuditEvent({
    exam_id: sheet.exam_id,
    actor_id: userId,
    event_type: 'ANSWERSHEET_SCANNED',
    metadata: { answer_sheet_id: answerSheetId, scan_url }
  });

  return db.prepare('SELECT * FROM answer_sheets WHERE id = ?').get(answerSheetId);
}

module.exports = { submitAnswer, submitExam, getSubmissions, registerAnswerSheet, scanAnswerSheet };
