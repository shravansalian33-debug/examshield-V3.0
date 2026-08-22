const { getDb } = require('../database/db');

/**
 * Get admin dashboard summary statistics.
 */
function getDashboardSummary() {
  const db = getDb();

  const totalExams = db.prepare('SELECT COUNT(*) as count FROM exams').get().count;
  const activeExams = db.prepare("SELECT COUNT(*) as count FROM exams WHERE status = 'ACTIVE'").get().count;
  const completedExams = db.prepare("SELECT COUNT(*) as count FROM exams WHERE status = 'COMPLETED'").get().count;
  const totalCandidates = db.prepare('SELECT COUNT(*) as count FROM candidates').get().count;
  const totalPapers = db.prepare('SELECT COUNT(*) as count FROM paper_instances').get().count;
  const totalSubmissions = db.prepare('SELECT COUNT(*) as count FROM answer_submissions').get().count;
  const totalAnswerSheets = db.prepare('SELECT COUNT(*) as count FROM answer_sheets').get().count;
  const totalAnomalies = db.prepare('SELECT COUNT(*) as count FROM anomalies').get().count;

  const anomaliesBySeverity = {
    critical: db.prepare("SELECT COUNT(*) as count FROM anomalies WHERE severity = 'CRITICAL'").get().count,
    high: db.prepare("SELECT COUNT(*) as count FROM anomalies WHERE severity = 'HIGH'").get().count,
    medium: db.prepare("SELECT COUNT(*) as count FROM anomalies WHERE severity = 'MEDIUM'").get().count,
    low: db.prepare("SELECT COUNT(*) as count FROM anomalies WHERE severity = 'LOW'").get().count
  };

  const examsByMode = {
    online: db.prepare("SELECT COUNT(*) as count FROM exams WHERE mode = 'ONLINE'").get().count,
    offline: db.prepare("SELECT COUNT(*) as count FROM exams WHERE mode = 'OFFLINE'").get().count,
    hybrid: db.prepare("SELECT COUNT(*) as count FROM exams WHERE mode = 'HYBRID'").get().count
  };

  const examsByStatus = {
    draft: db.prepare("SELECT COUNT(*) as count FROM exams WHERE status = 'DRAFT'").get().count,
    published: db.prepare("SELECT COUNT(*) as count FROM exams WHERE status = 'PUBLISHED'").get().count,
    active: activeExams,
    completed: completedExams,
    cancelled: db.prepare("SELECT COUNT(*) as count FROM exams WHERE status = 'CANCELLED'").get().count
  };

  const recentAuditEvents = db.prepare(
    'SELECT * FROM audit_events ORDER BY timestamp DESC LIMIT 10'
  ).all().map(e => ({
    ...e,
    metadata: e.metadata ? JSON.parse(e.metadata) : {}
  }));

  const totalAuditEvents = db.prepare('SELECT COUNT(*) as count FROM audit_events').get().count;

  return {
    exams: { total: totalExams, active: activeExams, completed: completedExams, byMode: examsByMode, byStatus: examsByStatus },
    candidates: { total: totalCandidates },
    papers: { total: totalPapers },
    submissions: { total: totalSubmissions },
    answerSheets: { total: totalAnswerSheets },
    anomalies: { total: totalAnomalies, bySeverity: anomaliesBySeverity },
    auditTrail: { total: totalAuditEvents, recent: recentAuditEvents }
  };
}

module.exports = { getDashboardSummary };
