const express = require('express');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { getAuditLog, verifyAuditChain } = require('../security/auditChain');

const router = express.Router();

// GET /api/exams/:id/audit-log — Get audit trail for an exam
router.get('/:id/audit-log', authenticate, authorize('admin', 'examiner'), (req, res) => {
  const { limit, offset } = req.query;
  const events = getAuditLog(req.params.id, limit ? parseInt(limit) : 100, offset ? parseInt(offset) : 0);
  const integrity = verifyAuditChain(req.params.id);

  res.json({
    exam_id: req.params.id,
    events,
    count: events.length,
    chain_integrity: integrity
  });
});

module.exports = router;
