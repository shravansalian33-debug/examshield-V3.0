import React, { useState, useEffect } from 'react';
import {
  History,
  ShieldCheck,
  Search,
  Filter,
  Link2,
  Lock,
  Layers,
  Clock,
  User,
  RefreshCw,
  Eye,
  FileCode
} from 'lucide-react';
import { auditApi } from '../api/audit';
import { examsApi } from '../api/exams';
import { HashChainVisualizer } from '../components/security/HashChainVisualizer';
import { HashDisplay } from '../components/common/HashDisplay';
import { Card } from '../components/common/Card';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { useNotification } from '../context/NotificationContext';

export function AuditTrailView({ selectedExamId }) {
  const [exams, setExams] = useState([]);
  const [currentExamId, setCurrentExamId] = useState(selectedExamId || '');
  const [events, setEvents] = useState([]);
  const [chainIntegrity, setChainIntegrity] = useState({ valid: true });
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('chain'); // 'chain' | 'table'
  const [selectedEventType, setSelectedEventType] = useState('ALL');
  const [selectedEvent, setSelectedEvent] = useState(null);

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

  const fetchAuditLog = async (idToFetch) => {
    const targetId = idToFetch || currentExamId;
    if (!targetId) return;

    setLoading(true);
    try {
      const res = await auditApi.getAuditLog(targetId);
      setEvents(res.events || []);
      setChainIntegrity(res.chain_integrity || { valid: true, totalEvents: res.events?.length || 0 });
    } catch (err) {
      showToast('danger', 'Audit Query Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentExamId) fetchAuditLog(currentExamId);
  }, [currentExamId]);

  const filteredEvents = events.filter(
    (e) => selectedEventType === 'ALL' || e.event_type === selectedEventType
  );

  const allEventTypes = ['ALL', ...new Set(events.map((e) => e.event_type))];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={24} style={{ color: 'var(--accent-cyan)' }} />
            Tamper-Evident Cryptographic Audit Ledger
          </h1>
          <p style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
            Immutable SHA-256 hash-chained event logs with instant mathematical verification.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <select
            className="form-select"
            value={currentExamId}
            onChange={(e) => setCurrentExamId(e.target.value)}
            style={{ width: '260px', fontSize: '0.8rem' }}
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title}
              </option>
            ))}
          </select>

          <button className="btn btn-secondary btn-sm" onClick={() => fetchAuditLog(currentExamId)}>
            <RefreshCw size={14} /> Verify Chain
          </button>
        </div>
      </div>

      {/* View Switcher & Event Type Filter */}
      <div
        style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>FILTER EVENT:</span>
          {allEventTypes.slice(0, 6).map((type) => (
            <button
              key={type}
              onClick={() => setSelectedEventType(type)}
              className={`btn btn-sm ${selectedEventType === type ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.72rem' }}
            >
              {type}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            className={`btn btn-sm ${viewMode === 'chain' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('chain')}
          >
            <Link2 size={13} /> Chain Visualizer
          </button>
          <button
            className={`btn btn-sm ${viewMode === 'table' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('table')}
          >
            <Layers size={13} /> Ledger Table
          </button>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="spin" style={{ color: 'var(--accent-cyan)', marginBottom: '0.5rem' }} />
          <div>Verifying cryptographic hash-chain integrity...</div>
        </div>
      ) : events.length === 0 ? (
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
          <History size={36} style={{ margin: '0 auto 0.75rem', color: 'var(--text-muted)' }} />
          <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-secondary)' }}>No Audit Records Found</div>
          <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>Select an active exam or run actions to populate the audit chain.</div>
        </div>
      ) : viewMode === 'chain' ? (
        <HashChainVisualizer events={filteredEvents} chainIntegrity={chainIntegrity} />
      ) : (
        <Card title={`Cryptographic Event Ledger (${filteredEvents.length})`} icon={History}>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Block #</th>
                  <th>Timestamp</th>
                  <th>Event Type</th>
                  <th>Actor</th>
                  <th>Paper ID</th>
                  <th>Prev Hash</th>
                  <th>Event Hash</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((ev, idx) => (
                  <tr key={ev.id || idx}>
                    <td className="font-mono" style={{ fontWeight: 800, color: 'var(--accent-cyan)' }}>
                      #{idx + 1}
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.75rem' }}>
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </td>
                    <td>
                      <span className="badge badge-purple">{ev.event_type}</span>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>{ev.actor_id ? ev.actor_id.substring(0, 8) : 'SYSTEM'}</td>
                    <td>
                      {ev.paper_id ? (
                        <span className="badge badge-cyan font-mono" style={{ fontSize: '0.65rem' }}>
                          {ev.paper_id.substring(0, 10)}...
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <HashDisplay hash={ev.previous_event_hash} length={4} />
                    </td>
                    <td>
                      <HashDisplay hash={ev.event_hash} length={4} />
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary btn-icon"
                        onClick={() => setSelectedEvent(ev)}
                        style={{ padding: '3px 6px' }}
                      >
                        <Eye size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Inspect Event Modal */}
      <Modal
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        title="Audit Event Cryptographic Block Inspector"
        footer={
          <button className="btn btn-secondary" onClick={() => setSelectedEvent(null)}>
            Close
          </button>
        }
      >
        {selectedEvent && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.85rem' }}>
            <div>
              <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>EVENT TYPE</span>
              <span className="badge badge-purple" style={{ fontSize: '0.85rem' }}>{selectedEvent.event_type}</span>
            </div>

            <div>
              <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>TIMESTAMP</span>
              <span className="font-mono">{new Date(selectedEvent.timestamp).toLocaleString()}</span>
            </div>

            <div>
              <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>PREVIOUS BLOCK HASH</span>
              <HashDisplay hash={selectedEvent.previous_event_hash} truncate={false} />
            </div>

            <div>
              <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>CURRENT BLOCK EVENT HASH</span>
              <HashDisplay hash={selectedEvent.event_hash} truncate={false} />
            </div>

            {selectedEvent.metadata && (
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem', marginBottom: '4px' }}>METADATA PAYLOAD</span>
                <pre
                  style={{
                    background: 'rgba(0, 0, 0, 0.4)',
                    padding: '0.75rem',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    color: 'var(--accent-cyan)',
                    fontFamily: 'var(--font-mono)',
                    overflowX: 'auto'
                  }}
                >
                  {JSON.stringify(selectedEvent.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
