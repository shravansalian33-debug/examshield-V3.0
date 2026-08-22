const express = require('express');
const Joi = require('joi');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { validate } = require('../middleware/validate');
const paperService = require('../services/paperService');

const router = express.Router();

// Schemas
const issuePaperSchema = Joi.object({
  candidate_id: Joi.string().allow(null),
  center_id: Joi.string().allow(null),
  issued_to: Joi.string().allow(null)
});

// GET /api/papers/:id — Get paper details
router.get('/:id', authenticate, authorize('admin', 'examiner', 'center_admin'), (req, res) => {
  const paper = paperService.getPaperById(req.params.id);
  if (!paper) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Paper not found' } });
  }
  res.json(paper);
});

// POST /api/papers/:id/issue — Issue paper to candidate/center
router.post('/:id/issue', authenticate, authorize('admin', 'examiner', 'center_admin'), validate(issuePaperSchema), (req, res, next) => {
  try {
    const paper = paperService.issuePaper(req.params.id, req.body, req.user.id);
    if (!paper) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Paper not found' } });
    }
    res.json(paper);
  } catch (err) { next(err); }
});

// GET /api/papers/:id/trace — Full traceability timeline
router.get('/:id/trace', authenticate, authorize('admin', 'examiner'), (req, res) => {
  const trace = paperService.tracePaper(req.params.id);
  if (!trace) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Paper not found' } });
  }
  res.json(trace);
});

module.exports = router;
