const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { errorHandler } = require('./middleware/errorHandler');

// Routes
const authRoutes = require('./routes/auth.routes');
const examRoutes = require('./routes/exam.routes');
const questionRoutes = require('./routes/question.routes');
const paperRoutes = require('./routes/paper.routes');
const answersheetRoutes = require('./routes/answersheet.routes');
const auditRoutes = require('./routes/audit.routes');
const anomalyRoutes = require('./routes/anomaly.routes');
const dashboardRoutes = require('./routes/dashboard.routes');

/**
 * Create and configure Express application.
 * Separated from server.js for testability.
 */
function createApp() {
  const app = express();

  // Security headers
  app.use(helmet());

  // CORS — allow frontend
  app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true
  }));

  // Request logging
  app.use(morgan('short'));

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'ExamShield API',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  });

  // Mount routes
  app.use('/api/auth', authRoutes);
  app.use('/api/exams', examRoutes);
  app.use('/api/exams', questionRoutes);   // /api/exams/:id/questions, /api/exams/:id/generate-secure-paper
  app.use('/api/exams', auditRoutes);      // /api/exams/:id/audit-log
  app.use('/api/exams', anomalyRoutes);    // /api/exams/:id/anomalies, /api/exams/:id/analyze
  app.use('/api/papers', paperRoutes);
  app.use('/api/answersheets', answersheetRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` }
    });
  });

  // Global error handler
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
