const express = require('express');
const Joi = require('joi');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { validate } = require('../middleware/validate');
const questionService = require('../services/questionService');
const paperService = require('../services/paperService');

const router = express.Router();

// Schemas
const addQuestionsSchema = Joi.object({
  questions: Joi.array().items(Joi.object({
    type: Joi.string().valid('MCQ', 'DESCRIPTIVE', 'NUMERICAL', 'TRUE_FALSE').default('MCQ'),
    content: Joi.string().min(1).required(),
    options: Joi.array().items(Joi.string()).when('type', { is: 'MCQ', then: Joi.required() }),
    correct_answer: Joi.string().allow('', null),
    marks: Joi.number().integer().min(1).default(1),
    negative_marks: Joi.number().min(0).default(0),
    order_index: Joi.number().integer().min(0),
    subject: Joi.string().allow(null)
  })).min(1).required(),
  encryption_password: Joi.string().allow(null)
});

const generatePaperSchema = Joi.object({
  shuffle: Joi.boolean().default(false),
  set_code: Joi.string().max(10).allow(null),
  center_id: Joi.string().allow(null)
});

// POST /api/exams/:id/questions — Add questions
// Admin can add any subject, central_admin can only add their assigned subject
router.post('/:id/questions', authenticate, authorize('admin', 'central_admin'), validate(addQuestionsSchema), (req, res, next) => {
  try {
    // Central admins: auto-tag subject and enforce subject restriction
    let subject = null;
    let encryptionPassword = req.body.encryption_password || null;

    if (req.user.role === 'central_admin') {
      // Get the central admin's assigned subject from the database
      const { getDb } = require('../database/db');
      const db = getDb();
      const userRecord = db.prepare('SELECT subject FROM users WHERE id = ?').get(req.user.id);
      if (!userRecord || !userRecord.subject) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Central admin has no subject assigned' } });
      }
      subject = userRecord.subject;
    }

    const result = questionService.addQuestions(
      req.params.id,
      req.body.questions,
      req.user.id,
      { subject, encryptionPassword }
    );

    if (result === null) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.status(201).json({ questions: result, count: result.length });
  } catch (err) { next(err); }
});

// GET /api/exams/:id/questions — Get questions
// Admin sees all, central_admin sees only their subject, candidates see no answers
router.get('/:id/questions', authenticate, (req, res) => {
  const includeAnswers = ['admin'].includes(req.user.role);

  let subjectFilter = null;
  let uploadedByFilter = null;

  if (req.user.role === 'central_admin') {
    // Central admins can only see their own subject's questions
    const { getDb } = require('../database/db');
    const db = getDb();
    const userRecord = db.prepare('SELECT subject FROM users WHERE id = ?').get(req.user.id);
    if (userRecord && userRecord.subject) {
      subjectFilter = userRecord.subject;
    }
    uploadedByFilter = req.user.id;
  }

  const questions = questionService.getQuestions(req.params.id, {
    includeAnswers,
    subjectFilter,
    uploadedByFilter
  });
  res.json({ questions, count: questions.length });
});

// GET /api/exams/:id/subjects — Get distinct subjects with question counts
router.get('/:id/subjects', authenticate, authorize('admin'), (req, res) => {
  const subjects = questionService.getExamSubjects(req.params.id);
  res.json({ subjects });
});

// POST /api/exams/:id/generate-secure-paper — Generate single secure paper instance
router.post('/:id/generate-secure-paper', authenticate, authorize('admin'), validate(generatePaperSchema), (req, res, next) => {
  try {
    const paper = paperService.generateSecurePaper(req.params.id, req.user.id, req.body);
    if (!paper) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.status(201).json(paper);
  } catch (err) { next(err); }
});

module.exports = router;
