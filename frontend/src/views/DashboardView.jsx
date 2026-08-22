import React, { useState, useEffect } from 'react';
import {
  FolderLock,
  FileKey2,
  Users,
  ShieldAlert,
  History,
  Activity,
  PlusCircle,
  Play,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { dashboardApi } from '../api/dashboard';
import { MetricStat } from '../components/common/MetricStat';
import { Card } from '../components/common/Card';
import { HashDisplay } from '../components/common/HashDisplay';
import { Badge, StatusBadge, ModeBadge, SeverityBadge } from '../components/common/Badge';
import { useNotification } from '../context/NotificationContext';

export function DashboardView({ setCurrentView, setSelectedExamId }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useNotification();

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const data = await dashboardApi.getSummary();
      setSummary(data);
    } catch (err) {
      showToast('danger', 'Telemetry Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading && !summary) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '0.75rem' }}>
        <RefreshCw size={24} className="spin" style={{ color: 'var(--accent-cyan)' }} />
        <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Polling ExamShield Telemetry...</span>
      </div>
    );
  }

  const exams = summary?.exams || { total: 0, active: 0, completed: 0, byMode: {}, byStatus: {} };
  const candidates = summary?.candidates || { total: 0 };
  const papers = summary?.papers || { total: 0 };
  const anomalies = summary?.anomalies || { total: 0, bySeverity: {} };
  const audit = summary?.auditTrail || { total: 0, recent: [] };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem' }}>
      {/* Top Banner & Refresh */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity size={24} style={{ color: 'var(--accent-cyan)' }} />
            Security Command Dashboard
          </h1>
          <p style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
            Live cryptographic telemetry across Online, Offline, and Hybrid examination vaults.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={fetchDashboardData}>
            <RefreshCw size={14} />
            <span>Sync Telemetry</span>
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setCurrentView('exams')}>
            <PlusCircle size={14} />
            <span>New Secure Exam</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1rem'
        }}
      >
        <MetricStat
          label="Total Examinations"
          value={exams.total}
          subtext={`${exams.active} Active • ${exams.completed} Completed`}
          icon={FolderLock}
          color="cyan"
          badge={<Badge variant="cyan">VAULT</Badge>}
        />
        <MetricStat
          label="Secure Paper Instances"
          value={papers.total}
          subtext="Cryptographically Fingerprinted"
          icon={FileKey2}
          color="purple"
          badge={<Badge variant="purple">SHA-256</Badge>}
        />
        <MetricStat
          label="Candidate Cohort"
          value={candidates.total}
          subtext={`${summary?.submissions?.total || 0} Telemetry Submissions`}
          icon={Users}
          color="green"
          badge={<Badge variant="success">SYNCED</Badge>}
        />
        <MetricStat
          label="Security Anomalies"
          value={anomalies.total}
          subtext={`${anomalies.bySeverity?.critical || 0} Critical • ${anomalies.bySeverity?.high || 0} High Risk`}
          icon={ShieldAlert}
          color={anomalies.total > 0 ? 'red' : 'green'}
          badge={anomalies.total > 0 ? <Badge variant="danger">EVIDENCE</Badge> : <Badge variant="success">CLEAR</Badge>}
        />
      </div>

      {/* Main Grid: Exam Modes & Quick Triggers */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.25rem'
        }}
      >
        {/* Mode Distribution & Compatibility */}
        <Card title="Multi-Mode Examination Matrix" icon={ShieldCheck}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span className="badge badge-cyan">ONLINE</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>Computer-Based Testing (CBT)</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>JEE / GATE Style real-time digital capture</div>
                </div>
              </div>
              <span className="font-mono" style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                {exams.byMode?.online || 0}
              </span>
            </div>

            <div
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span className="badge badge-purple">OFFLINE</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>Pen-and-Paper Descriptive</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>UPSC / CA Style barcode registration & scan</div>
                </div>
              </div>
              <span className="font-mono" style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                {exams.byMode?.offline || 0}
              </span>
            </div>

            <div
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span className="badge badge-blue">HYBRID</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>Dual-Track Combo</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Digital MCQ section + Physical descriptive sheet</div>
                </div>
              </div>
              <span className="font-mono" style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                {exams.byMode?.hybrid || 0}
              </span>
            </div>
          </div>
        </Card>

        {/* Rapid Control Actions */}
        <Card title="Mission Control Shortcuts" icon={Activity}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <button
              className="btn btn-secondary"
              onClick={() => setCurrentView('exams')}
              style={{ padding: '1rem', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto' }}
            >
              <FolderLock size={20} style={{ color: 'var(--accent-cyan)', marginBottom: '0.4rem' }} />
              <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>Create Exam Vault</span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Configure questions & security limits</span>
            </button>

            <button
              className="btn btn-secondary"
              onClick={() => setCurrentView('papers')}
              style={{ padding: '1rem', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto' }}
            >
              <FileKey2 size={20} style={{ color: 'var(--status-purple)', marginBottom: '0.4rem' }} />
              <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>Paper Traceability</span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Track cryptographic dispatch</span>
            </button>

            <button
              className="btn btn-secondary"
              onClick={() => setCurrentView('anomalies')}
              style={{ padding: '1rem', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto' }}
            >
              <ShieldAlert size={20} style={{ color: 'var(--status-danger)', marginBottom: '0.4rem' }} />
              <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>Anomaly Engine</span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Detect collusion & timing leaks</span>
            </button>

            <button
              className="btn btn-secondary"
              onClick={() => setCurrentView('audit')}
              style={{ padding: '1rem', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto' }}
            >
              <History size={20} style={{ color: 'var(--status-success)', marginBottom: '0.4rem' }} />
              <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>Audit Chain Ledger</span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Verify immutable hash-linkages</span>
            </button>
          </div>
        </Card>
      </div>

      {/* Live Cryptographic Audit Stream */}
      <Card
        title="Live Cryptographic Audit Feed"
        icon={History}
        extra={
          <button className="btn btn-secondary btn-sm" onClick={() => setCurrentView('audit')}>
            <span>View Full Chain Ledger</span>
            <ArrowUpRight size={14} />
          </button>
        }
      >
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Event Type</th>
                <th>Actor</th>
                <th>Target Paper / Exam</th>
                <th>Event SHA-256 Hash</th>
              </tr>
            </thead>
            <tbody>
              {audit.recent && audit.recent.length > 0 ? (
                audit.recent.slice(0, 7).map((ev) => (
                  <tr key={ev.id}>
                    <td className="font-mono" style={{ fontSize: '0.75rem' }}>
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </td>
                    <td>
                      <span className="badge badge-purple">{ev.event_type}</span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {ev.actor_id ? `${ev.actor_id.substring(0, 8)}...` : 'SYSTEM'}
                    </td>
                    <td>
                      {ev.paper_id ? (
                        <span className="badge badge-cyan font-mono" style={{ fontSize: '0.65rem' }}>
                          {ev.paper_id.substring(0, 12)}...
                        </span>
                      ) : ev.exam_id ? (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Exam: {ev.exam_id.substring(0, 8)}...
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <HashDisplay hash={ev.event_hash} length={6} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    No audit records recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
