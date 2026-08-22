import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Play,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Search,
  Filter,
  Users,
  Activity,
  Layers,
  Sparkles,
  RefreshCw,
  FileText
} from 'lucide-react';
import { anomaliesApi } from '../api/anomalies';
import { examsApi } from '../api/exams';
import { Card } from '../components/common/Card';
import { SeverityBadge, Badge } from '../components/common/Badge';
import { useNotification } from '../context/NotificationContext';

export function AnomalyCenterView({ selectedExamId }) {
  const [exams, setExams] = useState([]);
  const [currentExamId, setCurrentExamId] = useState(selectedExamId || '');
  const [anomalies, setAnomalies] = useState([]);
  const [summary, setSummary] = useState({ critical: 0, high: 0, medium: 0, low: 0 });
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedSeverity, setSelectedSeverity] = useState('ALL');

  const { showToast } = useNotification();

  // Load Exams
  useEffect(() => {
    async function loadExams() {
      try {
        const res = await examsApi.list();
        setExams(res.exams || []);
        if (!currentExamId && res.exams?.length > 0) {
          const completed = res.exams.find((e) => e.status === 'COMPLETED') || res.exams[0];
          setCurrentExamId(completed.id);
        }
      } catch (err) {
        showToast('danger', 'Failed to load exams', err.message);
      }
    }
    loadExams();
  }, []);

  // Fetch Anomalies
  const fetchAnomalies = async (idToFetch) => {
    const targetId = idToFetch || currentExamId;
    if (!targetId) return;

    setLoading(true);
    try {
      const res = await anomaliesApi.getAnomalies(targetId);
      const list = res.anomalies || [];
      setAnomalies(list);

      // Compute summary
      setSummary({
        critical: list.filter((a) => a.severity === 'CRITICAL').length,
        high: list.filter((a) => a.severity === 'HIGH').length,
        medium: list.filter((a) => a.severity === 'MEDIUM').length,
        low: list.filter((a) => a.severity === 'LOW').length
      });
    } catch (err) {
      showToast('danger', 'Failed to fetch anomalies', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentExamId) fetchAnomalies(currentExamId);
  }, [currentExamId]);

  // Run Deterministic Analysis
  const handleRunAnalysis = async () => {
    if (!currentExamId) return;

    setAnalyzing(true);
    try {
      const res = await anomaliesApi.analyze(currentExamId);
      showToast(
        'success',
        'Analysis Complete',
        `Evaluated answer vectors. Found ${res.total_anomalies} suspicious statistical patterns.`
      );
      fetchAnomalies(currentExamId);
    } catch (err) {
      showToast('danger', 'Analysis Failed', err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const filteredAnomalies = anomalies.filter(
    (a) => selectedSeverity === 'ALL' || a.severity === selectedSeverity
  );

  const highestRisk = anomalies.length > 0 ? Math.max(...anomalies.map((a) => a.risk_score || a.riskScore || 0)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem' }}>
      {/* Header & Trigger */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldAlert size={24} style={{ color: 'var(--status-danger)' }} />
            Post-Exam Anomaly Detection Center
          </h1>
          <p style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
            Deterministic statistical evidence engine. Evaluates vector similarity, timing collisions, and center clusters.
          </p>
        </div>

        {/* Exam Picker & Trigger Analysis */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <select
            className="form-select"
            value={currentExamId}
            onChange={(e) => setCurrentExamId(e.target.value)}
            style={{ width: '260px', fontSize: '0.8rem' }}
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title} ({ex.status})
              </option>
            ))}
          </select>

          <button
            className="btn btn-danger"
            onClick={handleRunAnalysis}
            disabled={analyzing || !currentExamId}
            style={{ boxShadow: 'var(--shadow-glow-danger)' }}
          >
            {analyzing ? <RefreshCw size={14} className="spin" /> : <Play size={14} />}
            <span>{analyzing ? 'Scanning Vectors...' : 'Run Anomaly Scan'}</span>
          </button>
        </div>
      </div>

      {/* Top Telemetry Risk Summary */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem'
        }}
      >
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            borderRadius: '10px',
            padding: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: 'var(--shadow-md)'
          }}
        >
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>PEAK RISK SCORE</div>
            <div className="font-mono" style={{ fontSize: '2rem', fontWeight: 800, color: highestRisk > 70 ? 'var(--status-danger)' : 'var(--status-warning)' }}>
              {highestRisk} <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>/ 100</span>
            </div>
          </div>
          <SeverityBadge severity={highestRisk >= 90 ? 'CRITICAL' : highestRisk >= 70 ? 'HIGH' : 'MEDIUM'} />
        </div>

        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            padding: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '0.4rem'
          }}
        >
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>SEVERITY BREAKDOWN</div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="badge badge-critical">{summary.critical} CRITICAL</span>
            <span className="badge badge-danger">{summary.high} HIGH</span>
            <span className="badge badge-warning">{summary.medium} MEDIUM</span>
            <span className="badge badge-cyan">{summary.low} LOW</span>
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            padding: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center'
          }}
        >
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>EVALUATION METHOD</div>
          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent-cyan)', marginTop: '0.2rem' }}>
            Deterministic Statistical Overlap
          </div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>No black-box ML • 100% Explainable Signals</div>
        </div>
      </div>

      {/* Severity Filter Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.5rem' }}>
        {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((s) => (
          <button
            key={s}
            onClick={() => setSelectedSeverity(s)}
            className={`btn btn-sm ${selectedSeverity === s ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.75rem' }}
          >
            {s} ({s === 'ALL' ? anomalies.length : summary[s.toLowerCase()] || 0})
          </button>
        ))}
      </div>

      {/* Anomalies List */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="spin" style={{ color: 'var(--accent-cyan)', marginBottom: '0.5rem' }} />
          <div>Retrieving anomaly telemetry...</div>
        </div>
      ) : filteredAnomalies.length === 0 ? (
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px dashed var(--border-subtle)',
            borderRadius: '10px',
            padding: '3rem',
            textAlign: 'center',
            color: 'var(--text-muted)'
          }}
        >
          <ShieldAlert size={36} style={{ margin: '0 auto 0.75rem', color: 'var(--status-success)' }} />
          <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-secondary)' }}>
            No Anomalies Flagged
          </div>
          <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
            Click <strong>"Run Anomaly Scan"</strong> to evaluate candidate submissions against statistical thresholds.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {filteredAnomalies.map((anom, idx) => {
            const risk = anom.risk_score ?? anom.riskScore ?? 0;
            const signalsList = anom.signals || [];
            const affected = anom.affected_candidates ?? anom.affectedCandidates ?? [];

            return (
              <div
                key={anom.id || idx}
                style={{
                  background: 'var(--bg-card)',
                  border: `1px solid ${
                    anom.severity === 'CRITICAL'
                      ? 'rgba(236, 72, 153, 0.5)'
                      : anom.severity === 'HIGH'
                      ? 'rgba(239, 68, 68, 0.4)'
                      : 'var(--border-subtle)'
                  }`,
                  borderRadius: '10px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                  boxShadow: 'var(--shadow-md)'
                }}
              >
                {/* Header: Type, Risk Score, Severity */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div
                      className="font-mono"
                      style={{
                        background: risk >= 90 ? 'var(--status-critical-bg)' : 'var(--status-danger-bg)',
                        border: `1px solid ${risk >= 90 ? 'var(--status-critical)' : 'var(--status-danger)'}`,
                        borderRadius: '6px',
                        padding: '0.25rem 0.6rem',
                        fontWeight: 800,
                        fontSize: '0.95rem',
                        color: risk >= 90 ? 'var(--status-critical)' : 'var(--status-danger)'
                      }}
                    >
                      RISK {risk}
                    </div>

                    <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>
                      {anom.type.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <SeverityBadge severity={anom.severity} />
                </div>

                {/* Signals Bullet List */}
                {signalsList.length > 0 && (
                  <div
                    style={{
                      background: 'rgba(0, 0, 0, 0.35)',
                      borderRadius: '6px',
                      padding: '0.75rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem'
                    }}
                  >
                    <span style={{ fontSize: '0.7rem', color: 'var(--accent-cyan)', fontWeight: 700, letterSpacing: '0.05em' }}>
                      DETECTED TELEMETRY SIGNALS:
                    </span>
                    {signalsList.map((sig, sIdx) => (
                      <div key={sIdx} style={{ fontSize: '0.82rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                        <span style={{ color: 'var(--accent-cyan)' }}>•</span>
                        <span>{sig}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Statistical Evidence Explanation */}
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.45' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Statistical Evidence: </strong>
                  {anom.explanation}
                </div>

                {/* Affected Candidates */}
                {affected.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '0.65rem' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Users size={12} /> AFFECTED CANDIDATES ({affected.length}):
                    </span>
                    {affected.map((cId, cIdx) => (
                      <span key={cIdx} className="badge badge-purple font-mono" style={{ fontSize: '0.7rem' }}>
                        {typeof cId === 'string' ? cId.substring(0, 8) : cId}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
