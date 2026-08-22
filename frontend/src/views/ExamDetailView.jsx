import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  FolderLock,
  Clock,
  Award,
  Layers,
  FileKey2,
  Play,
  CheckCircle2,
  ShieldAlert,
  History,
  PlusCircle,
  Eye,
  EyeOff,
  RefreshCw,
  Sparkles,
  UserCheck,
  Users,
  Lock,
  Shield
} from 'lucide-react';
import { examsApi } from '../api/exams';
import { questionsApi } from '../api/questions';
import { Card } from '../components/common/Card';
import { Modal } from '../components/common/Modal';
import { StatusBadge, ModeBadge, Badge } from '../components/common/Badge';
import { useNotification } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';

export function ExamDetailView({ examId, onBack, setCurrentView, setSelectedPaperId }) {
  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Modals
  const [showAddQuestionsModal, setShowAddQuestionsModal] = useState(false);
  const [showGeneratePaperModal, setShowGeneratePaperModal] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  
  // Security monitoring
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [candidateViolations, setCandidateViolations] = useState([]);
  const [loadingViolations, setLoadingViolations] = useState(false);
  const [showViolationsModal, setShowViolationsModal] = useState(false);

  // Question form
  const [newQuestion, setNewQuestion] = useState({
    type: 'MCQ',
    content: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correct_answer: 'A',
    marks: 4,
    negative_marks: 1
  });

  // Generate Paper options
  const [paperOptions, setPaperOptions] = useState({
    set_code: 'A',
    center_id: 'CENTER-001',
    shuffle: false
  });

  const { showToast } = useNotification();
  const { user } = useAuth();
  const isAdminOrExaminer = user?.role === 'admin' || user?.role === 'examiner';

  const fetchExamDetails = async () => {
    setLoading(true);
    try {
      const [examData, qData] = await Promise.all([
        examsApi.getById(examId),
        questionsApi.getQuestions(examId).catch(() => ({ questions: [] }))
      ]);
      setExam(examData);
      setQuestions(qData.questions || []);

      if (isAdminOrExaminer) {
        try {
          const candRes = await examsApi.getCandidates(examId);
          setCandidates(candRes.candidates || []);
        } catch (cErr) {
          console.warn('Failed to retrieve candidates list:', cErr.message);
        }
      }
    } catch (err) {
      showToast('danger', 'Failed to load exam details', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (examId) fetchExamDetails();
  }, [examId]);

  const handleOpenViolations = async (cand) => {
    setSelectedCandidate(cand);
    setLoadingViolations(true);
    setShowViolationsModal(true);
    try {
      const res = await examsApi.getViolations(examId, cand.id);
      setCandidateViolations(res.violations || []);
    } catch (err) {
      showToast('danger', 'Failed to retrieve violation logs', err.message);
    } finally {
      setLoadingViolations(false);
    }
  };

  // Lifecycle Transitions
  const handlePublish = async () => {
    setActionLoading(true);
    try {
      await examsApi.publish(examId);
      showToast('success', 'Exam Published', 'Exam state updated to PUBLISHED');
      fetchExamDetails();
    } catch (err) {
      showToast('danger', 'Publish Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleStart = async () => {
    setActionLoading(true);
    try {
      await examsApi.start(examId);
      showToast('success', 'Exam Started', 'Exam is now ACTIVE for testing');
      fetchExamDetails();
    } catch (err) {
      showToast('danger', 'Start Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleComplete = async () => {
    setActionLoading(true);
    try {
      await examsApi.complete(examId);
      showToast('success', 'Exam Completed', 'Exam closed. Ready for Anomaly Analysis.');
      fetchExamDetails();
    } catch (err) {
      showToast('danger', 'Complete Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!newQuestion.content.trim()) {
      showToast('warning', 'Validation Error', 'Question content is required');
      return;
    }

    const payload = {
      type: newQuestion.type,
      content: newQuestion.content,
      options: newQuestion.type === 'MCQ' ? [newQuestion.optionA, newQuestion.optionB, newQuestion.optionC, newQuestion.optionD] : null,
      correct_answer: newQuestion.correct_answer,
      marks: parseInt(newQuestion.marks) || 1,
      negative_marks: parseFloat(newQuestion.negative_marks) || 0
    };

    setActionLoading(true);
    try {
      await questionsApi.addQuestions(examId, [payload]);
      showToast('success', 'Question Added', 'Question locked in examination repository');
      setShowAddQuestionsModal(false);
      setNewQuestion({
        type: 'MCQ',
        content: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correct_answer: 'A',
        marks: 4,
        negative_marks: 1
      });
      fetchExamDetails();
    } catch (err) {
      showToast('danger', 'Add Question Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleGeneratePaper = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const generated = await questionsApi.generateSecurePaper(examId, paperOptions);
      showToast('success', 'Secure Paper Generated', `Paper ${generated.id} sealed with SHA-256 fingerprint`);
      setShowGeneratePaperModal(false);
      if (setSelectedPaperId) setSelectedPaperId(generated.id);
      setCurrentView('papers');
    } catch (err) {
      showToast('danger', 'Paper Generation Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading && !exam) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '0.75rem' }}>
        <RefreshCw size={24} className="spin" style={{ color: 'var(--accent-cyan)' }} />
        <span>Loading Control Room for Exam {examId}...</span>
      </div>
    );
  }

  if (!exam) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h3>Exam Not Found</h3>
        <button className="btn btn-secondary" onClick={onBack} style={{ marginTop: '1rem' }}>
          <ArrowLeft size={16} /> Back to Hub
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem' }}>
      {/* Back button & Title */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button className="btn btn-secondary btn-icon" onClick={onBack}>
            <ArrowLeft size={18} />
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ModeBadge mode={exam.mode} />
              <StatusBadge status={exam.status} />
            </div>
            <h1 style={{ fontSize: '1.4rem', marginTop: '0.25rem' }}>{exam.title}</h1>
          </div>
        </div>

        {/* Dynamic Lifecycle State Machine Action Bar */}
        {isAdminOrExaminer && (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {exam.status === 'DRAFT' && (
              <>
                <button className="btn btn-secondary btn-sm" onClick={() => setShowAddQuestionsModal(true)}>
                  <PlusCircle size={14} /> Add Question
                </button>
                <button className="btn btn-primary btn-sm" onClick={handlePublish} disabled={actionLoading || questions.length === 0}>
                  <CheckCircle2 size={14} /> Publish Exam
                </button>
              </>
            )}

            {exam.status === 'PUBLISHED' && (
              <>
                <button className="btn btn-secondary btn-sm" onClick={() => setShowGeneratePaperModal(true)}>
                  <FileKey2 size={14} /> Generate Sealed Paper
                </button>
                <button className="btn btn-success btn-sm" onClick={handleStart} disabled={actionLoading}>
                  <Play size={14} /> Start Exam (Active)
                </button>
              </>
            )}

            {exam.status === 'ACTIVE' && (
              <>
                <button className="btn btn-primary btn-sm" onClick={() => setCurrentView('execution')}>
                  <Play size={14} /> Open Execution Deck
                </button>
                <button className="btn btn-danger btn-sm" onClick={handleComplete} disabled={actionLoading}>
                  <CheckCircle2 size={14} /> Complete Exam
                </button>
              </>
            )}

            {exam.status === 'COMPLETED' && (
              <>
                <button className="btn btn-danger btn-sm" onClick={() => setCurrentView('anomalies')}>
                  <ShieldAlert size={14} /> Run Anomaly Analysis
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setCurrentView('audit')}>
                  <History size={14} /> Audit Trail
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Meta Specs Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem'
        }}
      >
        <div className="card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>EXAM ID</span>
          <div className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--accent-cyan)', marginTop: '0.2rem' }}>
            {exam.id}
          </div>
        </div>

        <div className="card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL QUESTIONS / MARKS</span>
          <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '0.2rem' }}>
            {questions.length} Questions • {exam.total_marks || 0} Marks
          </div>
        </div>

        <div className="card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>DURATION / PASSING SCORE</span>
          <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '0.2rem' }}>
            {exam.duration_minutes} Mins • {exam.passing_marks} Passing
          </div>
        </div>
      </div>

      {/* Description & Instructions */}
      <Card title="Security Parameters & Instructions" icon={FolderLock}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem' }}>
          <div>
            <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Overview: </span>
            <span>{exam.description || 'Standard examination protocol.'}</span>
          </div>
          {exam.instructions && (
            <div style={{ background: 'var(--bg-input)', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
              <span style={{ fontWeight: 700, color: 'var(--accent-cyan)', display: 'block', marginBottom: '0.25rem' }}>Instructions:</span>
              <p style={{ margin: 0, color: 'var(--text-primary)' }}>{exam.instructions}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Candidate Security & Monitoring Deck */}
      {isAdminOrExaminer && (
        <Card title="Candidate Security & Status Monitor" icon={Shield}>
          {candidates.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
              No candidates registered or present in this exam vault.
            </div>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Roll Number</th>
                    <th>Candidate Name</th>
                    <th>Center ID</th>
                    <th>Security Status</th>
                    <th>Violations Count</th>
                    <th>Infraction Logs</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((cand) => {
                    const count = cand.violation_count || 0;
                    const isExpelled = cand.status === 'EXPELLED';
                    
                    let statusLabel = '🟢 SECURE';
                    let badgeClass = 'badge-success';
                    
                    if (isExpelled) {
                      statusLabel = '🔴 TERMINATED';
                      badgeClass = 'badge-critical';
                    } else if (count >= 2) {
                      statusLabel = `🟡 WARNING (${count}/3)`;
                      badgeClass = 'badge-danger';
                    } else if (count === 1) {
                      statusLabel = `🟡 WARNING (1/3)`;
                      badgeClass = 'badge-warning';
                    } else if (cand.status === 'REGISTERED') {
                      statusLabel = '⚪ REGISTERED';
                      badgeClass = 'badge-muted';
                    }

                    return (
                      <tr key={cand.id}>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{cand.roll_number || 'N/A'}</td>
                        <td>{cand.full_name || cand.username}</td>
                        <td style={{ fontFamily: 'var(--font-mono)' }}>{cand.center_id || 'N/A'}</td>
                        <td>
                          <span className={`badge ${badgeClass}`}>{statusLabel}</span>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{count} / {MAX_VIOLATIONS}</td>
                        <td>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleOpenViolations(cand)}
                            disabled={count === 0 && !isExpelled}
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.72rem' }}
                          >
                            View Audit Log
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Question Repository */}
      <Card
        title={`Locked Question Repository (${questions.length})`}
        icon={Layers}
        extra={
          isAdminOrExaminer && (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAnswers(!showAnswers)}
              >
                {showAnswers ? <EyeOff size={14} /> : <Eye size={14} />}
                <span>{showAnswers ? 'Hide Answers' : 'Reveal Answer Keys'}</span>
              </button>
              {exam.status === 'DRAFT' && (
                <button className="btn btn-primary btn-sm" onClick={() => setShowAddQuestionsModal(true)}>
                  <PlusCircle size={14} /> Add Question
                </button>
              )}
            </div>
          )
        }
      >
        {questions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
            No questions loaded in this vault. Add questions to enable publishing.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {questions.map((q, idx) => (
              <div
                key={q.id || idx}
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="badge badge-cyan">Q{idx + 1}</span>
                    <span className="badge badge-purple">{q.type}</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Weight: <strong style={{ color: 'var(--text-primary)' }}>{q.marks} Mark(s)</strong>
                    {q.negative_marks > 0 && <span> (Neg: -{q.negative_marks})</span>}
                  </div>
                </div>

                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {q.content}
                </div>

                {q.options && q.options.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.25rem' }}>
                    {q.options.map((opt, oIdx) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      const isCorrect = q.correct_answer === letter;
                      return (
                        <div
                          key={oIdx}
                          style={{
                            background: showAnswers && isCorrect ? 'var(--status-success-bg)' : 'var(--bg-card)',
                            border: showAnswers && isCorrect ? '1px solid var(--status-success)' : '1px solid var(--border-subtle)',
                            borderRadius: '4px',
                            padding: '0.45rem 0.65rem',
                            fontSize: '0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem'
                          }}
                        >
                          <span style={{ fontWeight: 800, color: showAnswers && isCorrect ? 'var(--status-success)' : 'var(--text-muted)' }}>
                            {letter}.
                          </span>
                          <span>{opt}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add Question Modal */}
      <Modal
        isOpen={showAddQuestionsModal}
        onClose={() => setShowAddQuestionsModal(false)}
        title="Add Question to Vault Repository"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowAddQuestionsModal(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleAddQuestion} disabled={actionLoading}>
              Save Question
            </button>
          </>
        }
      >
        <form onSubmit={handleAddQuestion} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div className="form-group">
            <label className="form-label">Question Type</label>
            <select
              className="form-select"
              value={newQuestion.type}
              onChange={(e) => setNewQuestion({ ...newQuestion, type: e.target.value })}
            >
              <option value="MCQ">Multiple Choice Question (MCQ)</option>
              <option value="DESCRIPTIVE">Descriptive / Essay</option>
              <option value="NUMERICAL">Numerical Value</option>
              <option value="TRUE_FALSE">True / False</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Question Text *</label>
            <textarea
              className="form-textarea"
              value={newQuestion.content}
              onChange={(e) => setNewQuestion({ ...newQuestion, content: e.target.value })}
              placeholder="Enter full question content..."
              required
            />
          </div>

          {newQuestion.type === 'MCQ' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label className="form-label">Options</label>
              {['A', 'B', 'C', 'D'].map((opt) => (
                <div key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: 700, width: '20px' }}>{opt}:</span>
                  <input
                    type="text"
                    className="form-input"
                    value={newQuestion[`option${opt}`]}
                    onChange={(e) => setNewQuestion({ ...newQuestion, [`option${opt}`]: e.target.value })}
                    placeholder={`Option ${opt} text`}
                    required
                  />
                </div>
              ))}

              <div className="form-group" style={{ marginTop: '0.5rem' }}>
                <label className="form-label">Correct Option</label>
                <select
                  className="form-select"
                  value={newQuestion.correct_answer}
                  onChange={(e) => setNewQuestion({ ...newQuestion, correct_answer: e.target.value })}
                >
                  <option value="A">Option A</option>
                  <option value="B">Option B</option>
                  <option value="C">Option C</option>
                  <option value="D">Option D</option>
                </select>
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="form-group">
              <label className="form-label">Marks</label>
              <input
                type="number"
                className="form-input"
                value={newQuestion.marks}
                onChange={(e) => setNewQuestion({ ...newQuestion, marks: e.target.value })}
                min="1"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Negative Marks</label>
              <input
                type="number"
                step="0.5"
                className="form-input"
                value={newQuestion.negative_marks}
                onChange={(e) => setNewQuestion({ ...newQuestion, negative_marks: e.target.value })}
                min="0"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Generate Paper Modal */}
      <Modal
        isOpen={showGeneratePaperModal}
        onClose={() => setShowGeneratePaperModal(false)}
        title="Generate Cryptographically Sealed Paper Instance"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowGeneratePaperModal(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleGeneratePaper} disabled={actionLoading}>
              Generate & Seal Paper
            </button>
          </>
        }
      >
        <form onSubmit={handleGeneratePaper} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Generating a paper assigns a unique instance ID and computes an immutable SHA-256 cryptographic fingerprint of the question set.
          </p>

          <div className="form-group">
            <label className="form-label">Set Code / Series</label>
            <input
              type="text"
              className="form-input"
              value={paperOptions.set_code}
              onChange={(e) => setPaperOptions({ ...paperOptions, set_code: e.target.value })}
              placeholder="e.g. A, B, or C"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Target Examination Center</label>
            <input
              type="text"
              className="form-input"
              value={paperOptions.center_id}
              onChange={(e) => setPaperOptions({ ...paperOptions, center_id: e.target.value })}
              placeholder="e.g. CENTER-DELHI-001"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              id="shuffle"
              checked={paperOptions.shuffle}
              onChange={(e) => setPaperOptions({ ...paperOptions, shuffle: e.target.checked })}
              style={{ width: '16px', height: '16px' }}
            />
            <label htmlFor="shuffle" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
              Shuffle Question Sequence (Generates unique randomized order)
            </label>
          </div>
        </form>
      </Modal>

      {/* Security Violations Log Modal */}
      <Modal
        isOpen={showViolationsModal}
        onClose={() => setShowViolationsModal(false)}
        title={`Security Infraction Log Timeline`}
        footer={
          <button className="btn btn-secondary" onClick={() => setShowViolationsModal(false)}>
            Close Monitor
          </button>
        }
      >
        {selectedCandidate && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                borderRadius: '8px',
                padding: '0.85rem',
                fontSize: '0.85rem'
              }}
            >
              <div>
                Candidate Name: <strong>{selectedCandidate.full_name || selectedCandidate.username}</strong>
              </div>
              <div style={{ marginTop: '0.2rem' }}>
                Roll Number: <span className="font-mono" style={{ fontWeight: 700 }}>{selectedCandidate.roll_number}</span> | Center: <span className="font-mono">{selectedCandidate.center_id}</span>
              </div>
              <div style={{ marginTop: '0.2rem', color: selectedCandidate.status === 'EXPELLED' ? 'var(--status-danger)' : 'var(--status-warning)' }}>
                Current Status: <strong>{selectedCandidate.status === 'EXPELLED' ? 'LOCKED_EXPELLED' : 'ACTIVE_WARNING'}</strong>
              </div>
            </div>

            {loadingViolations ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                <RefreshCw size={24} className="spin" style={{ color: 'var(--accent-cyan)' }} />
              </div>
            ) : candidateViolations.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                No explicit infraction logs found. This candidate is currently operating securely.
              </div>
            ) : (
              <div className="table-container" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                <table className="table" style={{ fontSize: '0.8rem' }}>
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Infraction Type</th>
                      <th>Level</th>
                      <th>Metadata / Device Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidateViolations.map((v, index) => {
                      let typeLabel = v.violation_type;
                      let typeClass = 'badge-warning';
                      if (v.violation_type === 'TAB_SWITCH') {
                        typeLabel = 'TAB_SWITCH';
                        typeClass = 'badge-danger';
                      } else if (v.violation_type === 'FULLSCREEN_EXIT') {
                        typeLabel = 'FULLSCREEN_EXIT';
                        typeClass = 'badge-critical';
                      }

                      let parsedMeta = {};
                      try {
                        parsedMeta = JSON.parse(v.metadata || '{}');
                      } catch (e) {}

                      return (
                        <tr key={v.id || index}>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>
                            {new Date(v.timestamp).toLocaleTimeString()}
                          </td>
                          <td>
                            <span className={`badge ${typeClass}`}>{typeLabel}</span>
                          </td>
                          <td style={{ fontWeight: 700 }}>
                            {v.violation_count} / {MAX_VIOLATIONS}
                          </td>
                          <td style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                            {parsedMeta.screenResolution ? `Res: ${parsedMeta.screenResolution}` : ''}
                            {parsedMeta.trigger ? ` | Source: ${parsedMeta.trigger}` : ''}
                            {parsedMeta.state ? ` | State: ${parsedMeta.state}` : ''}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
