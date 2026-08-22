const express = require('express');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const dashboardService = require('../services/dashboardService');

const router = express.Router();

// GET /api/dashboard/summary — Admin dashboard data
router.get('/summary', authenticate, authorize('admin'), (req, res) => {
  const summary = dashboardService.getDashboardSummary();
  res.json(summary);
});

module.exports = router;
