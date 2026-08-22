import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  FolderLock,
  Clock,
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
  Users,
  Lock,
  Shield,
  KeyRound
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
  const [subjectsList, setSubjectsList] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Modals
  const [showAddQuestionsModal, setShowAddQuestionsModal] = useState(false);
  const [showGenerateSetsModal, setShowGenerateSetsModal] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  
  // Security monitoring
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [candidateViolations, setCandidateViolations] = useState([]);
  const [loadingViolations, setLoadingViolations] = useState(false);
  const [showViolationsModal, setShowViolationsModal] = useState(false);

  // OTP State
  const [generatedOtp, setGeneratedOtp] = useState(null);
  const [selectedInvigilator, setSelectedInvigilator] = useState('invigilator1');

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
    negative_marks: 1,
    encryptionPassword: 'central123'
  });

  const { showToast } = useNotification();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isCentralAdmin = user?.role === 'central_admin';

  const fetchExamDetails = async () => {
    setLoading(true);
    try {
      const [examData, qData] = await Promise.all([
        examsApi.getById(examId),
        questionsApi.getQuestions(examId).catch(() => ({ questions: [] }))
      ]);
      setExam(examData);
      setQuestions(qData.questions || []);

      if (isAdmin) {
        try {
          const [candRes, subRes, allocRes] = await Promise.all([
            examsApi.getCandidates(examId),
            questionsApi.getSubjects(examId).catch(() => ({ subjects: [] })),
            examsApi.getAllocations(examId).catch(() => ({ allocations: [] }))
          ]);
          setCandidates(candRes.candidates || []);
          setSubjectsList(subRes.subjects || []);
          setAllocations(allocRes.allocations || []);
        } catch (cErr) {
          console.warn('Failed to retrieve full admin metadata:', cErr.message);
        }
      }
    } catch (err) {
      showToast('danger', 'Failed to load exam details', err.message);
    } finally {
      setLoading(false);
    }
  };

  // Safe fix for final keyword syntax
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
      negative_marks: parseFloat(newQuestion.negative_marks) || 0,
      subject: isCentralAdmin ? user.subject : 'System General'
    };

    setActionLoading(true);
    try {
      await questionsApi.addQuestions(examId, [payload], newQuestion.encryptionPassword);
      showToast('success', 'Question Added (Encrypted)', 'Question locked and encrypted in repository');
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
        negative_marks: 1,
        encryptionPassword: 'central123'
      });
      fetchExamDetails();
    } catch (err) {
      showToast('danger', 'Add Question Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Generate 4 Sets
  const handleGenerateSets = async () => {
    setActionLoading(true);
    try {
      const res = await examsApi.generatePaperSets(examId);
      showToast('success', 'Sealed Paper Sets Created', `Successfully generated 4 sets (SET A-D)`);
      setShowGenerateSetsModal(false);
      fetchExamDetails();
    } catch (err) {
      showToast('danger', 'Failed to generate sets', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Allocate Papers Round-Robin
  const handleAllocatePapers = async () => {
    setActionLoading(true);
    try {
      const res = await examsApi.allocatePapers(examId);
      showToast('success', 'Paper Sets Distributed', res.message);
      fetchExamDetails();
    } catch (err) {
      showToast('danger', 'Allocation Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // OTP Generation
  const handleGenerateOtp = async () => {
    setActionLoading(true);
    try {
      const res = await examsApi.generateOTP(examId, selectedInvigilator);
      setGeneratedOtp(res);
      showToast('success', 'OTP Generated', `Authorized launcher token created`);
    } catch (err) {
      showToast('danger', 'OTP Generation Failed', err.message);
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
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {isCentralAdmin && exam.status === 'DRAFT' && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowAddQuestionsModal(true)}>
              <PlusCircle size={14} /> Upload {user.subject} Question
            </button>
          )}

          {isAdmin && (
            <>
              {exam.status === 'DRAFT' && (
                <button className="btn btn-primary btn-sm" onClick={handlePublish} disabled={actionLoading || questions.length === 0}>
                  <CheckCircle2 size={14} /> Publish Exam
                </button>
              )}

              {exam.status === 'PUBLISHED' && (
                <>
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowGenerateSetsModal(true)}>
                    <FileKey2 size={14} /> Generate 4 Paper Sets
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={handleAllocatePapers}
                    disabled={allocations.length > 0 || questions.length === 0}
                  >
                    <Users size={14} /> Allocate Papers
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowOtpModal(true)}>
                    <KeyRound size={14} /> Invigilator OTP
                  </button>
                  <button className="btn btn-success btn-sm" onClick={handleStart} disabled={actionLoading || allocations.length === 0}>
                    <Play size={14} /> Start Exam (Active)
                  </button>
                </>
              )}

              {exam.status === 'ACTIVE' && (
                <>
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowOtpModal(true)}>
                    <KeyRound size={14} /> View OTP Code
                  </button>
                  <button className="btn btn-primary btn-sm" onClick={() => setCurrentView('invigilator')}>
                    <Shield size={14} /> Open Live Monitor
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
            </>
          )}
        </div>
      </div>

      {/* Meta Specs Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div className="card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>EXAM ID</span>
          <div className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--accent-cyan)', marginTop: '0.2rem' }}>
            {exam.id}
          </div>
        </div>

        <div className="card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            {isCentralAdmin ? `${user.subject} Questions` : 'TOTAL QUESTIONS / MARKS'}
          </span>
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

      {/* Subject-Wise Upload Status Matrix (Admin Only) */}
      {isAdmin && (
        <Card title="Central Admins Question Upload Matrix" icon={Layers}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem', marginTop: '0.5rem' }}>
            {['Physics', 'Chemistry', 'Mathematics', 'English', 'Reasoning'].map(sub => {
              const matched = subjectsList.find(s => s.subject === sub);
              const count = matched ? matched.count : 0;
              return (
                <div key={sub} style={{
                  padding: '1rem',
                  background: 'var(--bg-secondary)',
                  border: count >= 5 ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem'
                }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700 }}>{sub.toUpperCase()}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>{count} / 5 <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 450 }}>Qns</span></div>
                  <div style={{ fontSize: '0.7rem', marginTop: '0.25rem', color: count >= 5 ? 'var(--status-success)' : 'var(--status-warning)' }}>
                    {count >= 5 ? '✓ Ready (Encrypted)' : '⚠ Awaiting Upload'}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Generated Paper Sets (Admin Only) */}
      {isAdmin && allocations.length > 0 && (
        <Card title="Distributed Cryptographic Paper Sets" icon={FileKey2}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem', marginTop: '0.5rem' }}>
            {['SET-A', 'SET-B', 'SET-C', 'SET-D'].map(set => {
              const matches = allocations.filter(a => a.paper_set === set);
              const fingerprint = matches[0]?.fingerprint || 'Pending Assembly';
              return (
                <div key={set} style={{
                  padding: '0.75rem 1rem',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}>
                  <div>
                    <span className="badge badge-cyan" style={{ fontSize: '0.75rem', fontWeight: 800 }}>{set}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: '0.75rem' }}>
                      Allocated Students: <strong>{matches.length}</strong>
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>Fingerprint:</span>
                    <code style={{ color: 'var(--accent-cyan)', background: 'var(--bg-primary)', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>
                      {fingerprint.substring(0, 16)}...
                    </code>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Candidate Security & Monitoring Deck (Admin Only) */}
      {isAdmin && (
        <Card title="Student Security & Tab Violation Monitor" icon={Shield}>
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
                    <th>Paper Set</th>
                    <th>Security Status</th>
                    <th>Violations Log</th>
                    <th>Infraction Details</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((cand) => {
                    const count = cand.violation_count || 0;
                    const isExpelled = cand.status === 'EXPELLED';
                    
                    let statusLabel = '🟢 SECURE';
                    let badgeClass = 'badge-success';
                    
                    if (isExpelled) {
                      statusLabel = '🔴 TERMINATED (Expelled)';
                      badgeClass = 'badge-critical';
                    } else if (count >= 1) {
                      statusLabel = `🔴 VIOLATED (Terminated)`;
                      badgeClass = 'badge-critical';
                    } else if (cand.status === 'REGISTERED') {
                      statusLabel = '⚪ REGISTERED';
                      badgeClass = 'badge-muted';
                    }

                    // Look up paper allocation set
                    const alloc = allocations.find(a => a.id === cand.id);
                    const setCode = alloc ? alloc.paper_set : 'Unallocated';

                    return (
                      <tr key={cand.id}>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{cand.roll_number || 'N/A'}</td>
                        <td>{cand.full_name || cand.username}</td>
                        <td>
                          <span className="badge badge-cyan">{setCode}</span>
                        </td>
                        <td>
                          <span className={`badge ${badgeClass}`}>{statusLabel}</span>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{count} / 1 Strike</td>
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
        title={isCentralAdmin ? `Locked ${user.subject} Question Repository` : `Locked Question Repository (${questions.length})`}
        icon={Layers}
        extra={
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setShowAnswers(!showAnswers)}
            >
              {showAnswers ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>{showAnswers ? 'Hide Answers' : 'Reveal Answer Keys'}</span>
            </button>
          </div>
        }
      >
        {questions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
            No questions uploaded yet. Upload questions to enable publishing.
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
                <div style={{ display: 'flex', alignItems: 'center', justify_content: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="badge badge-cyan">Q{idx + 1}</span>
                    <span className="badge badge-purple">{q.subject || 'General'}</span>
                    <span className="badge badge-muted">{q.type}</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Weight: <strong style={{ color: 'var(--text-primary)' }}>{q.marks} Mark(s)</strong>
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
        title={`Add Encrypted Question for Subject: ${isCentralAdmin ? user.subject : 'General'}`}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowAddQuestionsModal(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleAddQuestion} disabled={actionLoading}>
              Save Question (Encrypt)
            </button>
          </>
        }
      >
        <form onSubmit={handleAddQuestion} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div className="form-group">
            <label className="form-label">Subject (Read-Only)</label>
            <input
              type="text"
              className="form-input"
              value={isCentralAdmin ? user.subject : 'System General'}
              disabled
              style={{ background: 'var(--bg-secondary)', color: 'var(--text-muted)' }}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Encryption Key Password (credentials protection)</label>
            <input
              type="password"
              className="form-input"
              value={newQuestion.encryptionPassword}
              onChange={(e) => setNewQuestion({ ...newQuestion, encryptionPassword: e.target.value })}
              placeholder="Password to encrypt this question set"
              required
            />
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Using separate credentials protects uploader privacy. Admin will auto-assemble sets using Master keys.
            </p>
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

      {/* Generate sets modal */}
      <Modal
        isOpen={showGenerateSetsModal}
        onClose={() => setShowGenerateSetsModal(false)}
        title="Assemble and Shuffle 4 Question Paper Sets"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowGenerateSetsModal(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleGenerateSets} disabled={actionLoading}>
              Assemble SET A-D
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            This will combine questions from all 5 Central Admins, verify encryption integrity, and generate 4 shuffled sets (SET-A, SET-B, SET-C, SET-D) sealed with SHA-256 fingerprints.
          </p>
        </div>
      </Modal>

      {/* OTP Modal */}
      <Modal
        isOpen={showOtpModal}
        onClose={() => setShowOtpModal(false)}
        title="Invigilator OTP Launch Gateway"
        footer={
          <button className="btn btn-secondary" onClick={() => setShowOtpModal(false)}>
            Close
          </button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="form-group">
            <label className="form-label">Select Target Invigilator</label>
            <select
              className="form-select"
              value={selectedInvigilator}
              onChange={(e) => setSelectedInvigilator(e.target.value)}
            >
              <option value="invigilator1">Mr. Verma (invigilator1)</option>
            </select>
          </div>

          <button className="btn btn-primary" onClick={handleGenerateOtp} disabled={actionLoading}>
            Generate 6-Digit Launch OTP
          </button>

          {generatedOtp && (
            <div style={{
              background: 'var(--bg-secondary)',
              border: '2px dashed var(--accent-cyan)',
              borderRadius: '8px',
              padding: '1.5rem',
              textAlign: 'center',
              marginTop: '0.5rem'
            }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>
                INVIGILATOR AUTHORIZATION CODE (OTP)
              </span>
              <div style={{
                fontSize: '2.5rem',
                fontWeight: 900,
                color: 'var(--accent-cyan)',
                letterSpacing: '0.2em',
                margin: '0.5rem 0'
              }}>
                {generatedOtp.otp_code}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--status-warning)' }}>
                ⚠ Valid for 5 minutes. Provide to invigilator for launch.
              </span>
            </div>
          )}
        </div>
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
            <div style={{
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              borderRadius: '8px',
              padding: '0.85rem',
              fontSize: '0.85rem'
            }}>
              <div>Candidate Name: <strong>{selectedCandidate.full_name || selectedCandidate.username}</strong></div>
              <div style={{ marginTop: '0.2rem' }}>Roll Number: <span className="font-mono" style={{ fontWeight: 700 }}>{selectedCandidate.roll_number}</span></div>
              <div style={{ marginTop: '0.2rem', color: 'var(--status-danger)' }}>
                Current Status: <strong>{selectedCandidate.status === 'EXPELLED' ? 'LOCKED_EXPELLED' : 'TERMINATED_VIOLATION'}</strong>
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
                      let typeClass = 'badge-critical';
                      return (
                        <tr key={v.id || index}>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>
                            {new Date(v.timestamp).toLocaleTimeString()}
                          </td>
                          <td>
                            <span className={`badge ${typeClass}`}>{typeLabel}</span>
                          </td>
                          <td style={{ fontWeight: 700 }}>1 Strike (Terminated)</td>
                          <td style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                            {JSON.stringify(v.metadata)}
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
