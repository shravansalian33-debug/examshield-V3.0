import React, { useState, useEffect } from 'react';
import {
  FolderLock,
  PlusCircle,
  Search,
  Filter,
  ArrowRight,
  Clock,
  Award,
  Layers,
  FileKey2,
  ShieldAlert,
  History,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { examsApi } from '../api/exams';
import { questionsApi } from '../api/questions';
import { Card } from '../components/common/Card';
import { Modal } from '../components/common/Modal';
import { StatusBadge, ModeBadge, Badge } from '../components/common/Badge';
import { useNotification } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';

export function ExamsView({ onSelectExam, setCurrentView }) {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMode, setSelectedMode] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const { showToast } = useNotification();
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'examiner';

  // New Exam Form State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    mode: 'ONLINE',
    duration_minutes: 180,
    passing_marks: 40,
    instructions: ''
  });

  const fetchExams = async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedMode !== 'ALL') params.mode = selectedMode;
      if (selectedStatus !== 'ALL') params.status = selectedStatus;
      const res = await examsApi.list(params);
      setExams(res.exams || []);
    } catch (err) {
      showToast('danger', 'Failed to fetch exams', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExams();
  }, [selectedMode, selectedStatus]);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      showToast('warning', 'Validation Error', 'Exam title is required');
      return;
    }

    setCreating(true);
    try {
      const created = await examsApi.create(formData);
      showToast('success', 'Exam Created', `Exam "${created.title}" stored securely in Vault`);
      setShowCreateModal(false);
      setFormData({
        title: '',
        description: '',
        mode: 'ONLINE',
        duration_minutes: 180,
        passing_marks: 40,
        instructions: ''
      });
      fetchExams();
    } catch (err) {
      showToast('danger', 'Create Exam Failed', err.message);
    } finally {
      setCreating(false);
    }
  };

  const filteredExams = exams.filter((e) =>
    e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (e.description && e.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem' }}>
      {/* Header & Create Trigger */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FolderLock size={24} style={{ color: 'var(--accent-cyan)' }} />
            Examination Vault & Lifecycle Hub
          </h1>
          <p style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
            Configure examination modes, generate cryptographically sealed papers, and manage testing lifecycles.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={fetchExams}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
          {canManage && (
            <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
              <PlusCircle size={16} />
              <span>Create Exam Vault</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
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
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>MODE:</span>
          {['ALL', 'ONLINE', 'OFFLINE', 'HYBRID'].map((m) => (
            <button
              key={m}
              onClick={() => setSelectedMode(m)}
              className={`btn btn-sm ${selectedMode === m ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.75rem' }}
            >
              {m}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ position: 'relative', width: '220px' }}>
            <input
              type="text"
              className="form-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search exams..."
              style={{ paddingLeft: '2rem', padding: '0.4rem 0.6rem 0.4rem 2rem', fontSize: '0.8rem' }}
            />
            <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          </div>
        </div>
      </div>

      {/* Exams Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="spin" style={{ color: 'var(--accent-cyan)', marginBottom: '0.5rem' }} />
          <div>Loading Examination Vault...</div>
        </div>
      ) : filteredExams.length === 0 ? (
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
          <FolderLock size={36} style={{ margin: '0 auto 0.75rem', color: 'var(--text-muted)' }} />
          <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-secondary)' }}>No Exams Matching Filter</div>
          <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>Create a new exam or reset filter parameters.</div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '1.25rem'
          }}
        >
          {filteredExams.map((exam) => (
            <div
              key={exam.id}
              className="card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'transform var(--transition-fast), border-color var(--transition-fast)',
                cursor: 'pointer'
              }}
              onClick={() => onSelectExam(exam.id)}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--accent-cyan)';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-subtle)';
                e.currentTarget.style.transform = 'none';
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <ModeBadge mode={exam.mode} />
                  <StatusBadge status={exam.status} />
                </div>

                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '0.4rem', color: 'var(--text-primary)' }}>
                  {exam.title}
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem', lineHeight: '1.4' }}>
                  {exam.description || 'No description provided.'}
                </p>
              </div>

              <div>
                {/* Key Meta Metrics */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '0.5rem',
                    background: 'rgba(0, 0, 0, 0.3)',
                    borderRadius: '6px',
                    padding: '0.65rem',
                    fontSize: '0.75rem',
                    marginBottom: '1rem'
                  }}
                >
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem' }}>DURATION</span>
                    <span style={{ fontWeight: 700 }}>{exam.duration_minutes} mins</span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem' }}>PASS MARKS</span>
                    <span style={{ fontWeight: 700 }}>{exam.passing_marks} / {exam.total_marks || '—'}</span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem' }}>CREATED</span>
                    <span className="font-mono">{new Date(exam.created_at).toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Card Action Link */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '0.75rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    ID: <span className="font-mono">{exam.id.substring(0, 8)}...</span>
                  </span>
                  <span style={{ color: 'var(--accent-cyan)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '3px' }}>
                    Open Control Room <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Exam Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Initialize New Examination Vault"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleCreateExam} disabled={creating}>
              {creating ? 'Creating Vault...' : 'Create & Lock Vault'}
            </button>
          </>
        }
      >
        <form onSubmit={handleCreateExam} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Examination Title *</label>
            <input
              type="text"
              className="form-input"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. National Aptitude Screening 2026"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Examination Mode *</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              {[
                { id: 'ONLINE', label: 'ONLINE CBT', desc: 'Real-time candidate digital capture' },
                { id: 'OFFLINE', label: 'OFFLINE', desc: 'Physical sheet barcode scan' },
                { id: 'HYBRID', label: 'HYBRID', desc: 'Digital MCQ + Physical descriptive' }
              ].map((mode) => (
                <div
                  key={mode.id}
                  onClick={() => setFormData({ ...formData, mode: mode.id })}
                  style={{
                    background: formData.mode === mode.id ? 'var(--accent-cyan-bg)' : 'var(--bg-input)',
                    border: formData.mode === mode.id ? '1px solid var(--accent-cyan)' : '1px solid var(--border-subtle)',
                    borderRadius: '6px',
                    padding: '0.65rem',
                    cursor: 'pointer',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.8rem', color: formData.mode === mode.id ? 'var(--accent-cyan)' : 'var(--text-primary)' }}>
                    {mode.label}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {mode.desc}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-textarea"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Provide scope and context for this examination..."
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Duration (Minutes)</label>
              <input
                type="number"
                className="form-input"
                value={formData.duration_minutes}
                onChange={(e) => setFormData({ ...formData, duration_minutes: parseInt(e.target.value) || 180 })}
                min="1"
                max="1440"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Passing Marks</label>
              <input
                type="number"
                className="form-input"
                value={formData.passing_marks}
                onChange={(e) => setFormData({ ...formData, passing_marks: parseInt(e.target.value) || 0 })}
                min="0"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Instructions</label>
            <textarea
              className="form-textarea"
              value={formData.instructions}
              onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
              placeholder="Candidate instructions..."
              style={{ minHeight: '60px' }}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
