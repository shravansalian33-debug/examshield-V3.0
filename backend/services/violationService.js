const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { recordAuditEvent } = require('../security/auditChain');

/**
 * Record a security violation for a candidate's secure exam session.
 */
function recordViolation({ exam_id, candidate_id, violation_type, question_id, violation_count, metadata }, userId) {
  const db = getDb();
  const id = uuidv4();

  // Validate candidate exists and belongs to this exam
  const candidate = db.prepare('SELECT * FROM candidates WHERE id = ? AND exam_id = ?').get(candidate_id, exam_id);
  if (!candidate) {
    throw Object.assign(new Error('Candidate session not found'), { statusCode: 404, code: 'NOT_FOUND' });
  }

  if (candidate.status === 'EXPELLED') {
    return { success: false, message: 'Examination is already terminated', status: 'EXPELLED', violation_count };
  }

  // Insert violation log
  db.prepare(`
    INSERT INTO exam_violations (id, exam_id, candidate_id, violation_type, question_id, violation_count, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    exam_id,
    candidate_id,
    violation_type,
    question_id || null,
    violation_count,
    metadata ? JSON.stringify(metadata) : null
  );

  let newStatus = candidate.status;
  // If max violations reached (typically 3), expel the candidate and lock out the exam
  if (violation_count >= 3) {
    newStatus = 'EXPELLED';
    db.prepare("UPDATE candidates SET status = 'EXPELLED' WHERE id = ?").run(candidate_id);

    // Record exam termination audit event
    recordAuditEvent({
      exam_id,
      actor_id: userId,
      event_type: 'EXAM_COMPLETED', // Use standard event or record metadata
      metadata: { 
        candidate_id, 
        terminated: true, 
        reason: 'MAX_VIOLATIONS_REACHED', 
        violation_type 
      }
    });
  } else {
    // Record security warning event
    recordAuditEvent({
      exam_id,
      actor_id: userId,
      event_type: 'EXAM_SUBMITTED', // Record telemetry info
      metadata: { 
        candidate_id, 
        violation: true, 
        violation_type, 
        violation_count 
      }
    });
  }

  return {
    success: true,
    id,
    violation_count,
    status: newStatus
  };
}

/**
 * Get all violations logged for an exam/candidate.
 */
function getViolations(examId, candidateId = null) {
  const db = getDb();
  if (candidateId) {
    return db.prepare(`
      SELECT * FROM exam_violations 
      WHERE exam_id = ? AND candidate_id = ? 
      ORDER BY timestamp ASC
    `).all(examId, candidateId);
  }
  return db.prepare(`
    SELECT * FROM exam_violations 
    WHERE exam_id = ? 
    ORDER BY timestamp ASC
  `).all(examId);
}

/**
 * Retrieve candidate details for a logged-in user and exam.
 */
function getCandidateAttempt(examId, userId) {
  const db = getDb();
  return db.prepare('SELECT * FROM candidates WHERE exam_id = ? AND user_id = ?').get(examId, userId);
}

/**
 * Retrieve all candidates for an exam with their violation counts and names.
 */
function getCandidatesWithViolations(examId) {
  const db = getDb();
  return db.prepare(`
    SELECT c.*, u.username, u.full_name,
           (SELECT COUNT(*) FROM exam_violations WHERE candidate_id = c.id) as violation_count
    FROM candidates c
    LEFT JOIN users u ON c.user_id = u.id
    WHERE c.exam_id = ?
    ORDER BY violation_count DESC, c.roll_number ASC
  `).all(examId);
}

module.exports = {
  recordViolation,
  getViolations,
  getCandidateAttempt,
  getCandidatesWithViolations
};
