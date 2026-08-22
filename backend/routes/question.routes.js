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
    order_index: Joi.number().integer().min(0)
  })).min(1).required()
});

const generatePaperSchema = Joi.object({
  shuffle: Joi.boolean().default(false),
  set_code: Joi.string().max(10).allow(null),
  center_id: Joi.string().allow(null)
});

// POST /api/exams/:id/questions — Add questions
router.post('/:id/questions', authenticate, authorize('admin', 'examiner'), validate(addQuestionsSchema), (req, res, next) => {
  try {
    const result = questionService.addQuestions(req.params.id, req.body.questions, req.user.id);
    if (result === null) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.status(201).json({ questions: result, count: result.length });
  } catch (err) { next(err); }
});

// GET /api/exams/:id/questions — Get questions
router.get('/:id/questions', authenticate, (req, res) => {
  const includeAnswers = ['admin', 'examiner'].includes(req.user.role);
  const questions = questionService.getQuestions(req.params.id, includeAnswers);
  res.json({ questions, count: questions.length });
});

// POST /api/exams/:id/generate-secure-paper — Generate secure paper instance
router.post('/:id/generate-secure-paper', authenticate, authorize('admin', 'examiner'), validate(generatePaperSchema), (req, res, next) => {
  try {
    const paper = paperService.generateSecurePaper(req.params.id, req.user.id, req.body);
    if (!paper) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.status(201).json(paper);
  } catch (err) { next(err); }
});

module.exports = router;
