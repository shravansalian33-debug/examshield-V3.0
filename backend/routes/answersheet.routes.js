const express = require('express');
const Joi = require('joi');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { validate } = require('../middleware/validate');
const submissionService = require('../services/submissionService');

const router = express.Router();

// Schemas
const registerSheetSchema = Joi.object({
  candidate_id: Joi.string().allow(null),
  exam_id: Joi.string().uuid().required(),
  paper_instance_id: Joi.string().allow(null),
  metadata: Joi.object().allow(null)
});

const scanSheetSchema = Joi.object({
  scan_url: Joi.string().uri().allow(null),
  verified_by: Joi.string().allow(null)
});

// POST /api/answersheets/register — Register a physical answer sheet
router.post('/register', authenticate, authorize('admin', 'examiner', 'center_admin'), validate(registerSheetSchema), (req, res, next) => {
  try {
    const result = submissionService.registerAnswerSheet(req.body, req.user.id);
    res.status(201).json(result);
  } catch (err) { next(err); }
});

// POST /api/answersheets/:id/scan — Record scan/upload of answer sheet
router.post('/:id/scan', authenticate, authorize('admin', 'examiner', 'center_admin'), validate(scanSheetSchema), (req, res, next) => {
  try {
    const result = submissionService.scanAnswerSheet(req.params.id, req.body, req.user.id);
    if (!result) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Answer sheet not found' } });
    }
    res.json(result);
  } catch (err) { next(err); }
});

module.exports = router;
