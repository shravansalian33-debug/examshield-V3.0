import React, { useState, useEffect } from 'react';
import {
  FileKey2,
  Search,
  ShieldCheck,
  Send,
  History,
  Clock,
  User,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { papersApi } from '../api/papers';
import { examsApi } from '../api/exams';
import { FingerprintCard } from '../components/security/FingerprintCard';
import { HashDisplay } from '../components/common/HashDisplay';
import { Modal } from '../components/common/Modal';
import { Card } from '../components/common/Card';
import { StatusBadge, Badge } from '../components/common/Badge';
import { useNotification } from '../context/NotificationContext';

export function SecurePaperView({ initialPaperId }) {
  const [paperId, setPaperId] = useState(initialPaperId || '');
  const [paper, setPaper] = useState(null);
  const [traceTimeline, setTraceTimeline] = useState([]);
  const [loading, setLoading] = useState(false);

  // Issue modal
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueData, setIssueData] = useState({
    center_id: 'CENTER-DELHI-001',
    issued_to: 'Center In-Charge (Rajesh Kumar)',
    candidate_id: ''
  });
  const [issuing, setIssuing] = useState(false);

  const { showToast } = useNotification();

  const fetchPaperTrace = async (idToFetch) => {
    const targetId = idToFetch || paperId;
    if (!targetId) return;

    setLoading(true);
    try {
      const trace = await papersApi.trace(targetId);
      setPaper(trace.paper);
      setTraceTimeline(trace.timeline || []);
    } catch (err) {
      showToast('danger', 'Trace Lookup Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPaperId) {
      setPaperId(initialPaperId);
      fetchPaperTrace(initialPaperId);
    }
  }, [initialPaperId]);

  const handleIssuePaper = async (e) => {
    e.preventDefault();
    if (!paper) return;

    setIssuing(true);
    try {
      const updated = await papersApi.issue(paper.id, issueData);
      showToast('success', 'Paper Dispatched & Issued', `Paper ${paper.id} recorded in audit custody chain`);
      setShowIssueModal(false);
      fetchPaperTrace(paper.id);
    } catch (err) {
      showToast('danger', 'Paper Issuance Failed', err.message);
    } finally {
      setIssuing(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem' }}>
      {/* Header */}
      <div>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileKey2 size={24} style={{ color: 'var(--accent-cyan)' }} />
          Question Paper Cryptographic Traceability
        </h1>
        <p style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
          Real-time custody tracking answering: <em>"Which paper instance was issued to whom/where, when was it generated, and what happened to it?"</em>
        </p>
      </div>

      {/* Paper ID Search Bar */}
      <div
        style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
          padding: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
          <input
            type="text"
            className="form-input font-mono"
            value={paperId}
            onChange={(e) => setPaperId(e.target.value)}
            placeholder="Enter Paper Instance ID (e.g. PAP-mt4a...)"
            style={{ paddingLeft: '2.2rem' }}
          />
          <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        </div>

        <button className="btn btn-primary" onClick={() => fetchPaperTrace(paperId)} disabled={loading || !paperId.trim()}>
          {loading ? <RefreshCw size={14} className="spin" /> : <Search size={14} />}
          <span>Query Trace Ledger</span>
        </button>
      </div>

      {/* Main Results View */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="spin" style={{ color: 'var(--accent-cyan)', marginBottom: '0.5rem' }} />
          <div>Tracing cryptographic chain of custody...</div>
        </div>
      ) : !paper ? (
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
          <FileKey2 size={36} style={{ margin: '0 auto 0.75rem', color: 'var(--text-muted)' }} />
          <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-secondary)' }}>No Paper Instance Selected</div>
          <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
            Enter a Paper ID above or generate one inside any exam control room.
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
          {/* Left: Fingerprint Seal Card */}
          <div>
            <FingerprintCard
              paper={paper}
              onIssue={() => setShowIssueModal(true)}
            />
          </div>

          {/* Right: Chronological Custody Chain Timeline */}
          <Card title="Chain of Custody Timeline" icon={History}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {traceTimeline.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '1rem', textAlign: 'center' }}>
                  No custody state changes recorded yet.
                </div>
              ) : (
                traceTimeline.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    style={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '0.85rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="badge badge-purple">{item.event_type}</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Clock size={12} /> {new Date(item.timestamp).toLocaleString()}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Actor: <strong style={{ color: 'var(--text-primary)' }}>{item.actor_id || 'System'}</strong>
                    </div>

                    {item.metadata && Object.keys(item.metadata).length > 0 && (
                      <div
                        style={{
                          background: 'rgba(0, 0, 0, 0.3)',
                          borderRadius: '4px',
                          padding: '0.4rem 0.6rem',
                          fontSize: '0.72rem',
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--text-secondary)'
                        }}
                      >
                        {JSON.stringify(item.metadata)}
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '0.4rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Event Hash:</span>
                      <HashDisplay hash={item.event_hash} length={6} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Issue Paper Modal */}
      <Modal
        isOpen={showIssueModal}
        onClose={() => setShowIssueModal(false)}
        title="Issue Sealed Question Paper"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowIssueModal(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleIssuePaper} disabled={issuing}>
              {issuing ? 'Recording Issuance...' : 'Confirm Issuance & Log to Chain'}
            </button>
          </>
        }
      >
        <form onSubmit={handleIssuePaper} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Issuing a paper assigns it to an examination center or candidate and records a cryptographic event in the audit chain.
          </p>

          <div className="form-group">
            <label className="form-label">Examination Center ID *</label>
            <input
              type="text"
              className="form-input"
              value={issueData.center_id}
              onChange={(e) => setIssueData({ ...issueData, center_id: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Recipient / Center In-Charge</label>
            <input
              type="text"
              className="form-input"
              value={issueData.issued_to}
              onChange={(e) => setIssueData({ ...issueData, issued_to: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Candidate ID (Optional for 1-to-1 mapping)</label>
            <input
              type="text"
              className="form-input"
              value={issueData.candidate_id}
              onChange={(e) => setIssueData({ ...issueData, candidate_id: e.target.value })}
              placeholder="Leave empty for center batch distribution"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
