const express = require('express');
const Joi = require('joi');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { validate } = require('../middleware/validate');
const examService = require('../services/examService');
const submissionService = require('../services/submissionService');

const router = express.Router();

// Schemas
const createExamSchema = Joi.object({
  title: Joi.string().min(3).max(200).required(),
  description: Joi.string().max(2000).allow('', null),
  mode: Joi.string().valid('ONLINE', 'OFFLINE', 'HYBRID').default('ONLINE'),
  duration_minutes: Joi.number().integer().min(1).max(1440).default(180),
  scheduled_at: Joi.string().isoDate().allow(null),
  total_marks: Joi.number().integer().min(0).default(0),
  passing_marks: Joi.number().integer().min(0).default(0),
  instructions: Joi.string().max(5000).allow('', null)
});

const submitExamSchema = Joi.object({
  candidate_id: Joi.string().uuid().required(),
  answers: Joi.array().items(Joi.object({
    question_id: Joi.string().uuid().required(),
    answer: Joi.string().allow('', null).required(),
    time_taken_seconds: Joi.number().integer().min(0).allow(null)
  })).min(1).required()
});

// POST /api/exams — Create exam
router.post('/', authenticate, authorize('admin', 'examiner'), validate(createExamSchema), (req, res) => {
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

// POST /api/exams/:id/publish — Publish exam
router.post('/:id/publish', authenticate, authorize('admin', 'examiner'), (req, res, next) => {
  try {
    const exam = examService.publishExam(req.params.id, req.user.id);
    if (!exam) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.json(exam);
  } catch (err) { next(err); }
});

// POST /api/exams/:id/start — Start exam
router.post('/:id/start', authenticate, authorize('admin', 'examiner'), (req, res, next) => {
  try {
    const exam = examService.startExam(req.params.id, req.user.id);
    if (!exam) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.json(exam);
  } catch (err) { next(err); }
});

// POST /api/exams/:id/complete — Complete exam
router.post('/:id/complete', authenticate, authorize('admin', 'examiner'), (req, res, next) => {
  try {
    const exam = examService.completeExam(req.params.id, req.user.id);
    if (!exam) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.json(exam);
  } catch (err) { next(err); }
});

// POST /api/exams/:id/submit — Submit exam answers
router.post('/:id/submit', authenticate, validate(submitExamSchema), (req, res, next) => {
  try {
    const { candidate_id, answers } = req.body;
    const result = submissionService.submitExam(candidate_id, req.params.id, answers, req.user.id);
    res.json(result);
  } catch (err) { next(err); }
});

module.exports = router;
