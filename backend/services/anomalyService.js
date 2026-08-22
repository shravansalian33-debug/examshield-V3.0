const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');
const { recordAuditEvent } = require('../security/auditChain');

/**
 * Deterministic Post-Exam Anomaly Detection Engine
 *
 * Analyzes submissions for suspicious patterns using
 * explainable, deterministic algorithms. No ML, no black boxes.
 *
 * Detection signals:
 * 1. Answer similarity — high overlap between candidate answer vectors
 * 2. Identical sequences — exact same answer sequences
 * 3. Timing anomalies — impossibly fast submissions
 * 4. Center-level clustering — abnormal score distributions at centers
 * 5. Submission pattern anomalies — unusual submission timing
 */

/**
 * Run full anomaly analysis for an exam.
 * Returns array of detected anomalies with explanations.
 */
function analyzeExam(examId, userId) {
  const db = getDb();

  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) return null;

  const signals = [];

  // Collect all signals
  signals.push(...detectAnswerSimilarity(examId));
  signals.push(...detectIdenticalSequences(examId));
  signals.push(...detectTimingAnomalies(examId));
  signals.push(...detectCenterClusters(examId));
  signals.push(...detectSubmissionPatterns(examId));

  // Persist anomalies
  const anomalies = [];
  for (const signal of signals) {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO anomalies (id, exam_id, type, severity, risk_score, signals, explanation, affected_candidates, detected_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `).run(
      id, examId, signal.type, signal.severity, signal.riskScore,
      JSON.stringify(signal.signals), signal.explanation,
      JSON.stringify(signal.affectedCandidates)
    );
    anomalies.push({ id, ...signal });
  }

  recordAuditEvent({
    exam_id: examId,
    actor_id: userId,
    event_type: 'ANOMALY_ANALYSIS_RUN',
    metadata: { total_anomalies: anomalies.length, signal_types: [...new Set(anomalies.map(a => a.type))] }
  });

  return {
    exam_id: examId,
    analyzed_at: new Date().toISOString(),
    total_anomalies: anomalies.length,
    summary: {
      critical: anomalies.filter(a => a.severity === 'CRITICAL').length,
      high: anomalies.filter(a => a.severity === 'HIGH').length,
      medium: anomalies.filter(a => a.severity === 'MEDIUM').length,
      low: anomalies.filter(a => a.severity === 'LOW').length
    },
    anomalies
  };
}

/**
 * Signal 1: Answer Similarity Detection
 * Compares answer vectors between all candidate pairs.
 * Uses Jaccard similarity to find suspiciously similar responses.
 */
function detectAnswerSimilarity(examId) {
  const db = getDb();
  const candidates = db.prepare(
    'SELECT DISTINCT candidate_id FROM answer_submissions WHERE exam_id = ?'
  ).all(examId).map(r => r.candidate_id);

  if (candidates.length < 2) return [];

  // Build answer vectors
  const vectors = {};
  for (const cid of candidates) {
    const answers = db.prepare(
      'SELECT question_id, answer FROM answer_submissions WHERE exam_id = ? AND candidate_id = ? ORDER BY question_id'
    ).all(examId, cid);
    vectors[cid] = answers;
  }

  const anomalies = [];

  // Pairwise comparison
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const c1 = candidates[i];
      const c2 = candidates[j];
      const v1 = vectors[c1];
      const v2 = vectors[c2];

      if (v1.length === 0 || v2.length === 0) continue;

      // Build answer maps
      const map1 = new Map(v1.map(a => [a.question_id, a.answer]));
      const map2 = new Map(v2.map(a => [a.question_id, a.answer]));

      // Find common questions
      const commonQuestions = [...map1.keys()].filter(k => map2.has(k));
      if (commonQuestions.length === 0) continue;

      // Count matching answers
      let matches = 0;
      const matchedQuestions = [];
      for (const qid of commonQuestions) {
        if (map1.get(qid) === map2.get(qid)) {
          matches++;
          matchedQuestions.push(qid);
        }
      }

      const similarity = matches / commonQuestions.length;

      // Flag if similarity > 90% and at least 10 common questions
      if (similarity > 0.9 && commonQuestions.length >= 5) {
        const riskScore = Math.min(100, Math.round(similarity * 100));
        anomalies.push({
          type: 'ANSWER_SIMILARITY',
          severity: similarity > 0.95 ? 'HIGH' : 'MEDIUM',
          riskScore,
          signals: [
            `${(similarity * 100).toFixed(1)}% answer match between candidates`,
            `${matches}/${commonQuestions.length} identical answers`,
            `Matching questions: ${matchedQuestions.slice(0, 5).join(', ')}${matchedQuestions.length > 5 ? '...' : ''}`
          ],
          explanation: `Candidates ${c1.substring(0, 8)} and ${c2.substring(0, 8)} have ${(similarity * 100).toFixed(1)}% identical answers across ${commonQuestions.length} questions. This level of similarity is statistically improbable without collaboration.`,
          affectedCandidates: [c1, c2]
        });
      }
    }
  }

  return anomalies;
}

/**
 * Signal 2: Identical Answer Sequence Detection
 * Detects candidates with exactly the same ordered answer sequence.
 */
function detectIdenticalSequences(examId) {
  const db = getDb();
  const candidates = db.prepare(
    'SELECT DISTINCT candidate_id FROM answer_submissions WHERE exam_id = ?'
  ).all(examId).map(r => r.candidate_id);

  if (candidates.length < 2) return [];

  // Build ordered answer strings
  const sequences = {};
  for (const cid of candidates) {
    const answers = db.prepare(
      'SELECT answer FROM answer_submissions WHERE exam_id = ? AND candidate_id = ? ORDER BY question_id'
    ).all(examId, cid);
    sequences[cid] = answers.map(a => a.answer).join('|');
  }

  // Group by identical sequence
  const groups = {};
  for (const [cid, seq] of Object.entries(sequences)) {
    if (!groups[seq]) groups[seq] = [];
    groups[seq].push(cid);
  }

  const anomalies = [];
  for (const [seq, cids] of Object.entries(groups)) {
    if (cids.length > 1 && seq.length > 0) {
      anomalies.push({
        type: 'IDENTICAL_SEQUENCE',
        severity: 'CRITICAL',
        riskScore: 100,
        signals: [
          `${cids.length} candidates have EXACTLY identical answer sequences`,
          `Complete answer vector match including order`
        ],
        explanation: `${cids.length} candidates submitted perfectly identical answer sequences. The probability of this occurring by chance is essentially zero. This strongly indicates answer sharing or systematic copying.`,
        affectedCandidates: cids
      });
    }
  }

  return anomalies;
}

/**
 * Signal 3: Timing Anomaly Detection
 * Flags impossibly fast completion times.
 */
function detectTimingAnomalies(examId) {
  const db = getDb();
  const candidates = db.prepare(
    'SELECT DISTINCT candidate_id FROM answer_submissions WHERE exam_id = ?'
  ).all(examId).map(r => r.candidate_id);

  if (candidates.length === 0) return [];

  const anomalies = [];

  for (const cid of candidates) {
    const submissions = db.prepare(
      'SELECT time_taken_seconds FROM answer_submissions WHERE exam_id = ? AND candidate_id = ? AND time_taken_seconds IS NOT NULL'
    ).all(examId, cid);

    if (submissions.length === 0) continue;

    const totalTime = submissions.reduce((sum, s) => sum + s.time_taken_seconds, 0);
    const avgTime = totalTime / submissions.length;

    // Flag if average time per question is < 5 seconds (impossibly fast)
    if (avgTime < 5 && submissions.length >= 5) {
      anomalies.push({
        type: 'TIMING_ANOMALY',
        severity: 'HIGH',
        riskScore: Math.min(100, Math.round(95 - avgTime * 10)),
        signals: [
          `Average time per answer: ${avgTime.toFixed(1)} seconds`,
          `Total time: ${totalTime} seconds for ${submissions.length} questions`,
          `Minimum reading time not met`
        ],
        explanation: `Candidate ${cid.substring(0, 8)} averaged ${avgTime.toFixed(1)} seconds per question across ${submissions.length} questions. This is below the minimum time required to read and comprehend the questions, indicating pre-knowledge of answers or automated submission.`,
        affectedCandidates: [cid]
      });
    }

    // Also flag extremely fast individual answers (< 2 seconds)
    const instantAnswers = submissions.filter(s => s.time_taken_seconds < 2);
    if (instantAnswers.length >= 3) {
      anomalies.push({
        type: 'RAPID_FIRE_ANSWERS',
        severity: 'MEDIUM',
        riskScore: Math.min(80, 40 + instantAnswers.length * 5),
        signals: [
          `${instantAnswers.length} answers submitted in under 2 seconds each`,
          `Indicates possible automated or pre-filled responses`
        ],
        explanation: `Candidate ${cid.substring(0, 8)} submitted ${instantAnswers.length} answers in under 2 seconds each. While occasional fast answers are normal, this volume suggests automated assistance.`,
        affectedCandidates: [cid]
      });
    }
  }

  return anomalies;
}

/**
 * Signal 4: Center-Level Score Clustering
 * Detects abnormal score distributions at specific exam centers.
 */
function detectCenterClusters(examId) {
  const db = getDb();

  // Get candidates with center info
  const candidates = db.prepare(`
    SELECT c.id as candidate_id, c.center_id, c.user_id
    FROM candidates c
    WHERE c.exam_id = ? AND c.center_id IS NOT NULL
  `).all(examId);

  if (candidates.length < 4) return [];

  // Get correct answers
  const correctAnswers = {};
  const questions = db.prepare('SELECT id, correct_answer FROM questions WHERE exam_id = ?').all(examId);
  for (const q of questions) {
    correctAnswers[q.id] = q.correct_answer;
  }

  if (Object.keys(correctAnswers).length === 0) return [];

  // Calculate scores per candidate
  const centerScores = {};
  for (const cand of candidates) {
    const submissions = db.prepare(
      'SELECT question_id, answer FROM answer_submissions WHERE exam_id = ? AND candidate_id = ?'
    ).all(examId, cand.candidate_id);

    let score = 0;
    for (const sub of submissions) {
      if (correctAnswers[sub.question_id] && sub.answer === correctAnswers[sub.question_id]) {
        score++;
      }
    }

    if (!centerScores[cand.center_id]) centerScores[cand.center_id] = [];
    centerScores[cand.center_id].push({ candidateId: cand.candidate_id, score });
  }

  const anomalies = [];

  // Calculate overall mean and stddev
  const allScores = Object.values(centerScores).flat().map(c => c.score);
  const globalMean = allScores.reduce((a, b) => a + b, 0) / allScores.length;
  const globalStdDev = Math.sqrt(allScores.reduce((sum, s) => sum + (s - globalMean) ** 2, 0) / allScores.length);

  for (const [centerId, scores] of Object.entries(centerScores)) {
    if (scores.length < 2) continue;

    const centerMean = scores.reduce((sum, s) => sum + s.score, 0) / scores.length;
    const centerStdDev = Math.sqrt(scores.reduce((sum, s) => sum + (s.score - centerMean) ** 2, 0) / scores.length);

    // Flag: center mean significantly above global mean
    if (globalStdDev > 0 && (centerMean - globalMean) / globalStdDev > 2) {
      anomalies.push({
        type: 'CENTER_SCORE_CLUSTER',
        severity: 'HIGH',
        riskScore: Math.min(95, Math.round(70 + ((centerMean - globalMean) / globalStdDev) * 10)),
        signals: [
          `Center ${centerId} average score: ${centerMean.toFixed(1)} vs global average: ${globalMean.toFixed(1)}`,
          `Center is ${((centerMean - globalMean) / globalStdDev).toFixed(1)} standard deviations above mean`,
          `${scores.length} candidates at this center`
        ],
        explanation: `Center ${centerId} shows an abnormally high average score (${centerMean.toFixed(1)}) compared to the global average (${globalMean.toFixed(1)}). The center mean is more than 2 standard deviations above the exam average, suggesting possible systematic assistance at this center.`,
        affectedCandidates: scores.map(s => s.candidateId)
      });
    }

    // Flag: unusually low variance (everyone scores almost the same)
    if (centerStdDev < 1 && scores.length >= 3 && globalStdDev > 2) {
      anomalies.push({
        type: 'LOW_VARIANCE_CENTER',
        severity: 'MEDIUM',
        riskScore: 65,
        signals: [
          `Center ${centerId} score standard deviation: ${centerStdDev.toFixed(2)} vs global: ${globalStdDev.toFixed(2)}`,
          `All ${scores.length} candidates scored within a very narrow range`
        ],
        explanation: `Center ${centerId} shows unusually uniform scores (std dev: ${centerStdDev.toFixed(2)}) compared to the overall exam distribution (std dev: ${globalStdDev.toFixed(2)}). Natural score distributions have higher variance.`,
        affectedCandidates: scores.map(s => s.candidateId)
      });
    }
  }

  return anomalies;
}

/**
 * Signal 5: Submission Pattern Anomalies
 * Detects unusual submission timing patterns.
 */
function detectSubmissionPatterns(examId) {
  const db = getDb();
  const candidates = db.prepare(
    'SELECT DISTINCT candidate_id FROM answer_submissions WHERE exam_id = ?'
  ).all(examId).map(r => r.candidate_id);

  if (candidates.length === 0) return [];

  const anomalies = [];

  for (const cid of candidates) {
    const submissions = db.prepare(
      'SELECT submitted_at FROM answer_submissions WHERE exam_id = ? AND candidate_id = ? ORDER BY submitted_at ASC'
    ).all(examId, cid);

    if (submissions.length < 5) continue;

    // Check for burst submissions (many answers in very short window)
    const timestamps = submissions.map(s => new Date(s.submitted_at).getTime());
    const totalWindow = timestamps[timestamps.length - 1] - timestamps[0];

    // All answers submitted within 30 seconds
    if (totalWindow < 30000 && submissions.length > 10) {
      anomalies.push({
        type: 'BURST_SUBMISSION',
        severity: 'HIGH',
        riskScore: 85,
        signals: [
          `${submissions.length} answers submitted within ${(totalWindow / 1000).toFixed(0)} seconds`,
          `Average gap between submissions: ${(totalWindow / (submissions.length - 1) / 1000).toFixed(1)} seconds`
        ],
        explanation: `Candidate ${cid.substring(0, 8)} submitted all ${submissions.length} answers within a ${(totalWindow / 1000).toFixed(0)}-second window. This pattern is consistent with automated bulk submission rather than sequential answering.`,
        affectedCandidates: [cid]
      });
    }
  }

  return anomalies;
}

/**
 * Get previously detected anomalies for an exam.
 */
function getAnomalies(examId) {
  const db = getDb();
  const anomalies = db.prepare(
    'SELECT * FROM anomalies WHERE exam_id = ? ORDER BY risk_score DESC'
  ).all(examId);

  return anomalies.map(a => ({
    ...a,
    signals: JSON.parse(a.signals),
    affected_candidates: a.affected_candidates ? JSON.parse(a.affected_candidates) : []
  }));
}

module.exports = { analyzeExam, getAnomalies };
