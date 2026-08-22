const express = require('express');
const Joi = require('joi');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { validate } = require('../middleware/validate');
const examService = require('../services/examService');
const submissionService = require('../services/submissionService');
const violationService = require('../services/violationService');
const otpService = require('../services/otpService');
const allocationService = require('../services/allocationService');

const router = express.Router();

// ═══════════════════════════════════════════
// EXAM CRUD
// ═══════════════════════════════════════════

const createExamSchema = Joi.object({
  title: Joi.string().min(3).max(200).required(),
  description: Joi.string().max(2000).allow('', null),
  mode: Joi.string().valid('ONLINE', 'OFFLINE').default('ONLINE'),
  duration_minutes: Joi.number().integer().min(1).max(1440).default(180),
  scheduled_at: Joi.string().isoDate().allow(null),
  total_marks: Joi.number().integer().min(0).default(0),
  passing_marks: Joi.number().integer().min(0).default(0),
  instructions: Joi.string().max(5000).allow('', null)
});

// POST /api/exams — Create exam (admin only)
router.post('/', authenticate, authorize('admin'), validate(createExamSchema), (req, res) => {
  const exam = examService.createExam(req.body, req.user.id);
  res.status(201).json(exam);
});

// GET /api/exams — List exams
router.get('/', authenticate, (req, res) => {
  const { status, mode, limit, offset } = req.query;
  const exams = examService.listExams({
    status, mode,
    limit: limit ? parseInt(limit) : 50,
    offset: offset ? parseInt(offset) : 0
  });
  res.json({ exams, total: exams.length });
});

// GET /api/exams/:id — Get exam details
router.get('/:id', authenticate, (req, res) => {
  const exam = examService.getExamById(req.params.id);
  if (!exam) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
  }
  res.json(exam);
});

// POST /api/exams/:id/publish — Publish exam (admin only)
router.post('/:id/publish', authenticate, authorize('admin'), (req, res, next) => {
  try {
    const exam = examService.publishExam(req.params.id, req.user.id);
    if (!exam) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.json(exam);
  } catch (err) { next(err); }
});

// POST /api/exams/:id/start — Start exam (admin or verified invigilator)
router.post('/:id/start', authenticate, authorize('admin', 'invigilator'), (req, res, next) => {
  try {
    const exam = examService.startExam(req.params.id, req.user.id);
    if (!exam) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.json(exam);
  } catch (err) { next(err); }
});

// POST /api/exams/:id/complete — Complete exam (admin only)
router.post('/:id/complete', authenticate, authorize('admin'), (req, res, next) => {
  try {
    const exam = examService.completeExam(req.params.id, req.user.id);
    if (!exam) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.json(exam);
  } catch (err) { next(err); }
});

// ═══════════════════════════════════════════
// EXAM SUBMISSION
// ═══════════════════════════════════════════

const submitExamSchema = Joi.object({
  candidate_id: Joi.string().required(),
  answers: Joi.array().items(Joi.object({
    question_id: Joi.string().required(),
    answer: Joi.string().allow('', null).required(),
    time_taken_seconds: Joi.number().integer().min(0).allow(null)
  })).min(1).required()
});

// POST /api/exams/:id/submit — Submit exam answers
router.post('/:id/submit', authenticate, validate(submitExamSchema), (req, res, next) => {
  try {
    const { candidate_id, answers } = req.body;
    const result = submissionService.submitExam(candidate_id, req.params.id, answers, req.user.id);
    res.json(result);
  } catch (err) { next(err); }
});

// ═══════════════════════════════════════════
// PAPER SET GENERATION & ALLOCATION
// ═══════════════════════════════════════════

// POST /api/exams/:id/generate-sets — Generate 4 paper sets (admin only)
router.post('/:id/generate-sets', authenticate, authorize('admin'), (req, res, next) => {
  try {
    const paperService = require('../services/paperService');
    const sets = paperService.generatePaperSets(req.params.id, req.user.id, 4);
    res.json({ sets, message: `Generated ${sets.length} paper sets` });
  } catch (err) { next(err); }
});

// POST /api/exams/:id/allocate — Allocate papers to students (admin only)
router.post('/:id/allocate', authenticate, authorize('admin'), (req, res, next) => {
  try {
    const result = allocationService.allocatePapersToStudents(req.params.id, req.user.id);
    res.json(result);
  } catch (err) { next(err); }
});

// GET /api/exams/:id/my-paper — Get student's allocated paper
router.get('/:id/my-paper', authenticate, (req, res, next) => {
  try {
    const result = allocationService.getStudentPaper(req.params.id, req.user.id);
    if (!result) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No paper allocated for this exam' } });
    }
    res.json(result);
  } catch (err) { next(err); }
});

// GET /api/exams/:id/allocations — List all allocations (admin only)
router.get('/:id/allocations', authenticate, authorize('admin'), (req, res, next) => {
  try {
    const allocations = allocationService.listAllocations(req.params.id);
    res.json({ allocations, total: allocations.length });
  } catch (err) { next(err); }
});

// ═══════════════════════════════════════════
// OTP VERIFICATION (INVIGILATOR LAUNCH)
// ═══════════════════════════════════════════

const generateOTPSchema = Joi.object({
  invigilator_id: Joi.string().required()
});

const verifyOTPSchema = Joi.object({
  otp_code: Joi.string().length(6).required()
});

// POST /api/exams/:id/generate-otp — Admin generates OTP for invigilator
router.post('/:id/generate-otp', authenticate, authorize('admin'), validate(generateOTPSchema), (req, res, next) => {
  try {
    const result = otpService.generateOTP(req.params.id, req.body.invigilator_id);
    res.json(result);
  } catch (err) { next(err); }
});

// POST /api/exams/:id/verify-otp — Invigilator verifies OTP
router.post('/:id/verify-otp', authenticate, authorize('invigilator'), validate(verifyOTPSchema), (req, res, next) => {
  try {
    const result = otpService.verifyOTP(req.params.id, req.user.id, req.body.otp_code);
    res.json(result);
  } catch (err) { next(err); }
});

// ═══════════════════════════════════════════
// SECURE EXAM MODE — VIOLATIONS & CANDIDATES
// ═══════════════════════════════════════════

const recordViolationSchema = Joi.object({
  candidate_id: Joi.string().required(),
  violation_type: Joi.string().valid('TAB_SWITCH', 'FULLSCREEN_EXIT', 'WINDOW_HIDDEN', 'FOCUS_LOST').required(),
  question_id: Joi.string().allow(null, ''),
  violation_count: Joi.number().integer().min(1).required(),
  metadata: Joi.object().allow(null)
});

// GET /api/exams/:id/candidate — Get candidate mapping for current user
router.get('/:id/candidate', authenticate, (req, res, next) => {
  try {
    const candidate = violationService.getCandidateAttempt(req.params.id, req.user.id);
    if (!candidate) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Candidate registration not found for this exam' } });
    }
    res.json({ candidate });
  } catch (err) { next(err); }
});

// POST /api/exams/:id/violations — Log secure exam mode violation
router.post('/:id/violations', authenticate, validate(recordViolationSchema), (req, res, next) => {
  try {
    const result = violationService.recordViolation({
      exam_id: req.params.id,
      ...req.body
    }, req.user.id);
    res.json(result);
  } catch (err) { next(err); }
});

// GET /api/exams/:id/violations — Get violations list
router.get('/:id/violations', authenticate, (req, res, next) => {
  try {
    const { candidate_id } = req.query;
    if (req.user.role === 'candidate') {
      const candidate = violationService.getCandidateAttempt(req.params.id, req.user.id);
      if (!candidate || candidate.id !== candidate_id) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to violation logs' } });
      }
    }
    const violations = violationService.getViolations(req.params.id, candidate_id);
    res.json({ violations, total: violations.length });
  } catch (err) { next(err); }
});

// GET /api/exams/:id/candidates — List all candidates with violations (admin/invigilator)
router.get('/:id/candidates', authenticate, authorize('admin', 'invigilator'), (req, res, next) => {
  try {
    const candidates = violationService.getCandidatesWithViolations(req.params.id);
    res.json({ candidates, total: candidates.length });
  } catch (err) { next(err); }
});

module.exports = router;
