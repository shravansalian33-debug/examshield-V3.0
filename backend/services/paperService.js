const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { generatePaperFingerprint, generatePaperInstanceId } = require('../security/paperSecurity');
const { recordAuditEvent } = require('../security/auditChain');

const SET_CODES = ['SET-A', 'SET-B', 'SET-C', 'SET-D'];

/**
 * Generate 4 paper sets (SET-A through SET-D) for an exam.
 * Each set contains the same questions but in a different shuffled order.
 * Only admin can call this.
 */
function generatePaperSets(examId, userId, numberOfSets = 4) {
  const db = getDb();

  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) return null;

  if (!['DRAFT', 'PUBLISHED'].includes(exam.status)) {
    throw Object.assign(new Error('Papers can only be generated for DRAFT or PUBLISHED exams'), { statusCode: 400, code: 'INVALID_STATE' });
  }

  const questions = db.prepare('SELECT id FROM questions WHERE exam_id = ? ORDER BY order_index ASC').all(examId);
  if (questions.length === 0) {
    throw Object.assign(new Error('Cannot generate paper sets for exam with no questions'), { statusCode: 400, code: 'NO_QUESTIONS' });
  }

  const baseQuestionIds = questions.map(q => q.id);
  const generatedSets = [];

  const generateAll = db.transaction(() => {
    for (let i = 0; i < Math.min(numberOfSets, SET_CODES.length); i++) {
      const setCode = SET_CODES[i];

      // Shuffle the question order for this set
      const shuffledIds = [...baseQuestionIds].sort(() => Math.random() - 0.5);

      const id = generatePaperInstanceId();
      const fingerprint = generatePaperFingerprint(examId, shuffledIds, {
        set_code: setCode
      });

      const metadata = JSON.stringify({
        set_code: setCode,
        question_count: shuffledIds.length
      });

      db.prepare(`
        INSERT INTO paper_instances (id, exam_id, fingerprint, question_order, generated_by, status, set_code, metadata)
        VALUES (?, ?, ?, ?, ?, 'GENERATED', ?, ?)
      `).run(id, examId, fingerprint, JSON.stringify(shuffledIds), userId, setCode, metadata);

      recordAuditEvent({
        exam_id: examId,
        paper_id: id,
        actor_id: userId,
        event_type: 'PAPER_GENERATED',
        metadata: { fingerprint, set_code: setCode, question_count: shuffledIds.length }
      });

      generatedSets.push({ id, set_code: setCode, fingerprint, question_count: shuffledIds.length });
    }
    return generatedSets;
  });

  return generateAll();
}

/**
 * Generate a single secure paper instance for an exam (legacy support).
 */
function generateSecurePaper(examId, userId, options = {}) {
  const db = getDb();

  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) return null;

  if (!['DRAFT', 'PUBLISHED'].includes(exam.status)) {
    throw Object.assign(new Error('Papers can only be generated for DRAFT or PUBLISHED exams'), { statusCode: 400, code: 'INVALID_STATE' });
  }

  const questions = db.prepare('SELECT id FROM questions WHERE exam_id = ? ORDER BY order_index ASC').all(examId);
  if (questions.length === 0) {
    throw Object.assign(new Error('Cannot generate paper for exam with no questions'), { statusCode: 400, code: 'NO_QUESTIONS' });
  }

  let questionIds = questions.map(q => q.id);

  if (options.shuffle) {
    questionIds = [...questionIds].sort(() => Math.random() - 0.5);
  }

  const id = generatePaperInstanceId();
  const fingerprint = generatePaperFingerprint(examId, questionIds, {
    set_code: options.set_code,
    center_id: options.center_id
  });

  const metadata = JSON.stringify({
    set_code: options.set_code || null,
    center_id: options.center_id || null,
    question_count: questionIds.length
  });

  db.prepare(`
    INSERT INTO paper_instances (id, exam_id, fingerprint, question_order, generated_by, status, set_code, metadata)
    VALUES (?, ?, ?, ?, ?, 'GENERATED', ?, ?)
  `).run(id, examId, fingerprint, JSON.stringify(questionIds), userId, options.set_code || null, metadata);

  recordAuditEvent({
    exam_id: examId,
    paper_id: id,
    actor_id: userId,
    event_type: 'PAPER_GENERATED',
    metadata: { fingerprint, set_code: options.set_code, question_count: questionIds.length }
  });

  return getPaperById(id);
}

/**
 * Get paper instance by ID.
 */
function getPaperById(id) {
  const db = getDb();
  const paper = db.prepare('SELECT * FROM paper_instances WHERE id = ?').get(id);
  if (!paper) return null;

  return {
    ...paper,
    question_order: paper.question_order ? JSON.parse(paper.question_order) : [],
    metadata: paper.metadata ? JSON.parse(paper.metadata) : {}
  };
}

/**
 * Issue a paper to a candidate/center.
 */
function issuePaper(paperId, { candidate_id, center_id, issued_to }, userId) {
  const db = getDb();
  const paper = db.prepare('SELECT * FROM paper_instances WHERE id = ?').get(paperId);
  if (!paper) return null;

  if (paper.status !== 'GENERATED') {
    throw Object.assign(new Error('Paper can only be issued from GENERATED status'), { statusCode: 400, code: 'INVALID_STATE' });
  }

  db.prepare("UPDATE paper_instances SET status = 'ISSUED' WHERE id = ?").run(paperId);

  if (candidate_id) {
    db.prepare('UPDATE candidates SET paper_instance_id = ? WHERE id = ?').run(paperId, candidate_id);
  }

  recordAuditEvent({
    exam_id: paper.exam_id,
    paper_id: paperId,
    actor_id: userId,
    event_type: 'PAPER_ISSUED',
    metadata: { candidate_id, center_id, issued_to, fingerprint: paper.fingerprint }
  });

  return getPaperById(paperId);
}

/**
 * Get full trace of a paper instance.
 */
function tracePaper(paperId) {
  const db = getDb();
  const paper = getPaperById(paperId);
  if (!paper) return null;

  const events = db.prepare(
    'SELECT * FROM audit_events WHERE paper_id = ? ORDER BY timestamp ASC'
  ).all(paperId);

  return {
    paper,
    timeline: events.map(e => ({
      ...e,
      metadata: e.metadata ? JSON.parse(e.metadata) : {}
    }))
  };
}

/**
 * List papers for an exam.
 */
function listPapersByExam(examId) {
  const db = getDb();
  const papers = db.prepare('SELECT * FROM paper_instances WHERE exam_id = ? ORDER BY set_code ASC, generated_at DESC').all(examId);
  return papers.map(p => ({
    ...p,
    question_order: p.question_order ? JSON.parse(p.question_order) : [],
    metadata: p.metadata ? JSON.parse(p.metadata) : {}
  }));
}

module.exports = { generatePaperSets, generateSecurePaper, getPaperById, issuePaper, tracePaper, listPapersByExam };
