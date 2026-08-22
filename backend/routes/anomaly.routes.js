const express = require('express');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const anomalyService = require('../services/anomalyService');

const router = express.Router();

// GET /api/exams/:id/anomalies — Get detected anomalies
router.get('/:id/anomalies', authenticate, authorize('admin', 'examiner'), (req, res) => {
  const anomalies = anomalyService.getAnomalies(req.params.id);
  res.json({
    exam_id: req.params.id,
    anomalies,
    total: anomalies.length
  });
});

// POST /api/exams/:id/analyze — Run anomaly analysis
router.post('/:id/analyze', authenticate, authorize('admin', 'examiner'), (req, res, next) => {
  try {
    const result = anomalyService.analyzeExam(req.params.id, req.user.id);
    if (!result) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exam not found' } });
    }
    res.json(result);
  } catch (err) { next(err); }
});

module.exports = router;
