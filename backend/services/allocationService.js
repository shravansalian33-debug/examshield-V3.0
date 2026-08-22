const { getDb } = require('../database/db');
const { recordAuditEvent } = require('../security/auditChain');

const SET_CODES = ['SET-A', 'SET-B', 'SET-C', 'SET-D'];

/**
 * Allocate paper sets to registered candidates evenly.
 * Distributes SET-A, SET-B, SET-C, SET-D in round-robin across candidates.
 */
function allocatePapersToStudents(examId, adminUserId) {
  const db = getDb();

  // Get all registered candidates for this exam
  const candidates = db.prepare(
    "SELECT * FROM candidates WHERE exam_id = ? AND status IN ('REGISTERED', 'PRESENT') ORDER BY roll_number ASC"
  ).all(examId);

  if (candidates.length === 0) {
    throw Object.assign(new Error('No candidates registered for this exam'), { statusCode: 400, code: 'NO_CANDIDATES' });
  }

  // Get paper instances for this exam (should have 4 sets)
  const papers = db.prepare(
    "SELECT * FROM paper_instances WHERE exam_id = ? AND set_code IS NOT NULL ORDER BY set_code ASC"
  ).all(examId);

  if (papers.length === 0) {
    throw Object.assign(new Error('No paper sets generated. Generate paper sets first.'), { statusCode: 400, code: 'NO_PAPERS' });
  }

  // Build a map of set_code -> paper_instance_id
  const paperMap = {};
  papers.forEach(p => {
    paperMap[p.set_code] = p.id;
  });

  // Allocate round-robin
  const updateStmt = db.prepare(`
    UPDATE candidates
    SET allocated_set = ?, paper_instance_id = ?, allocated_at = datetime('now'), status = 'PRESENT'
    WHERE id = ?
  `);

  const allocateAll = db.transaction(() => {
    const allocations = [];
    candidates.forEach((cand, idx) => {
      const setCode = SET_CODES[idx % SET_CODES.length];
      const paperId = paperMap[setCode] || papers[0].id;
      updateStmt.run(setCode, paperId, cand.id);
      allocations.push({ candidate_id: cand.id, roll_number: cand.roll_number, set: setCode });
    });
    return allocations;
  });

  const allocations = allocateAll();

  recordAuditEvent({
    exam_id: examId,
    actor_id: adminUserId,
    event_type: 'PAPERS_ALLOCATED',
    metadata: { candidate_count: allocations.length, sets_used: [...new Set(allocations.map(a => a.set))] }
  });

  return {
    allocated: allocations.length,
    allocations,
    message: `Successfully allocated ${allocations.length} candidates across ${SET_CODES.length} paper sets`
  };
}

/**
 * Get which paper set a specific candidate is allocated.
 */
function getAllocation(examId, candidateId) {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM candidates WHERE exam_id = ? AND id = ?'
  ).get(examId, candidateId);
}

/**
 * Get the specific paper (questions in set order) for a student.
 * Students can only see their allocated paper.
 */
function getStudentPaper(examId, userId) {
  const db = getDb();

  // Find candidate record for this user + exam
  const candidate = db.prepare(
    'SELECT * FROM candidates WHERE exam_id = ? AND user_id = ?'
  ).get(examId, userId);

  if (!candidate) {
    return null;
  }

  if (!candidate.paper_instance_id) {
    return { candidate, questions: [], message: 'Paper not yet allocated' };
  }

  // Get the paper instance with question order
  const paper = db.prepare('SELECT * FROM paper_instances WHERE id = ?').get(candidate.paper_instance_id);
  if (!paper) {
    return { candidate, questions: [], message: 'Paper instance not found' };
  }

  const questionOrder = paper.question_order ? JSON.parse(paper.question_order) : [];

  // Fetch questions in the paper's specific order
  if (questionOrder.length === 0) {
    return { candidate, questions: [], set_code: candidate.allocated_set };
  }

  const placeholders = questionOrder.map(() => '?').join(',');
  const allQuestions = db.prepare(
    `SELECT id, exam_id, type, content, options, marks, negative_marks, subject FROM questions WHERE id IN (${placeholders})`
  ).all(...questionOrder);

  // Reorder to match the paper's sequence
  const questionMap = {};
  allQuestions.forEach(q => { questionMap[q.id] = q; });
  const orderedQuestions = questionOrder
    .map(qid => questionMap[qid])
    .filter(Boolean)
    .map(q => ({
      ...q,
      options: q.options ? JSON.parse(q.options) : null
    }));

  return {
    candidate,
    questions: orderedQuestions,
    set_code: candidate.allocated_set,
    paper_id: paper.id
  };
}

/**
 * List all allocations for an exam (admin view).
 */
function listAllocations(examId) {
  const db = getDb();
  return db.prepare(`
    SELECT c.*, u.full_name, u.username, p.set_code as paper_set, p.fingerprint
    FROM candidates c
    LEFT JOIN users u ON c.user_id = u.id
    LEFT JOIN paper_instances p ON c.paper_instance_id = p.id
    WHERE c.exam_id = ?
    ORDER BY c.roll_number ASC
  `).all(examId);
}

module.exports = { allocatePapersToStudents, getAllocation, getStudentPaper, listAllocations };
