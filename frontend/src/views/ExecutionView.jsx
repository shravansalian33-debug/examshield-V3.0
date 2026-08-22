import React, { useState, useEffect, useRef } from 'react';
import {
  Terminal,
  Clock,
  CheckCircle2,
  FileCheck,
  QrCode,
  Send,
  AlertCircle,
  Layers,
  Sparkles,
  RefreshCw,
  Lock,
  ShieldAlert,
  Play,
  RotateCcw
} from 'lucide-react';
import { examsApi } from '../api/exams';
import { questionsApi } from '../api/questions';
import { answersheetsApi } from '../api/answersheets';
import { Card } from '../components/common/Card';
import { BarcodePreview } from '../components/security/BarcodePreview';
import { Modal } from '../components/common/Modal';
import { ModeBadge, StatusBadge, Badge } from '../components/common/Badge';
import { useNotification } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { useSecureExamMode, MAX_VIOLATIONS } from '../hooks/useSecureExamMode';

export function ExecutionView({ selectedExamId }) {
  const [activeTab, setActiveTab] = useState('ONLINE'); // 'ONLINE' | 'OFFLINE'
  const [exams, setExams] = useState([]);
  const [currentExamId, setCurrentExamId] = useState(selectedExamId || '');
  const [currentExam, setCurrentExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Candidate attempt mapping
  const [candidate, setCandidate] = useState(null);
  const [candidateLoading, setCandidateLoading] = useState(true);

  // Online CBT State
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [qId]: { answer: 'A', time_taken_seconds: 45 } }
  const [markedReview, setMarkedReview] = useState(new Set());
  const [timeLeft, setTimeLeft] = useState(10800); // 3 hours in seconds fallback
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  // Offline Sheet State
  const [registeredSheets, setRegisteredSheets] = useState([]);
  const [showRegisterSheetModal, setShowRegisterSheetModal] = useState(false);
  const [sheetFormData, setSheetFormData] = useState({
    candidate_id: 'CAND-2026-DELHI-042',
    seat_number: 'DESK-A14'
  });

  const { showToast } = useNotification();
  const { user } = useAuth();
  const examContainerRef = useRef(null);

  // Initialize secure exam mode hook
  const secureMode = useSecureExamMode(
    currentExamId,
    candidate?.id,
    () => {
      // Callback when exam is terminated (3 violations reached)
      if (candidate) {
        setCandidate(prev => prev ? { ...prev, status: 'EXPELLED' } : null);
      }
    }
  );

  // Load Exams List
  useEffect(() => {
    async function loadExams() {
      try {
        const res = await examsApi.list();
        setExams(res.exams || []);
        if (!currentExamId && res.exams?.length > 0) {
          // Select an active or completed online exam if available
          const found = res.exams.find((e) => e.status === 'ACTIVE' || e.status === 'COMPLETED') || res.exams[0];
          setCurrentExamId(found.id);
        }
      } catch (err) {
        showToast('danger', 'Failed to load exams', err.message);
      }
    }
    loadExams();
  }, []);

  // Load Current Exam & Questions & Candidate Details
  useEffect(() => {
    if (!currentExamId || !user) return;

    async function loadData() {
      setLoading(true);
      setCandidateLoading(true);
      try {
        const exData = await examsApi.getById(currentExamId);
        setCurrentExam(exData);
        setSubmittedSuccess(false);

        if (exData.mode === 'OFFLINE') {
          setActiveTab('OFFLINE');
          const qData = await questionsApi.getQuestions(currentExamId).catch(() => ({ questions: [] }));
          setQuestions(qData.questions || []);

          try {
            const res = await examsApi.getCandidateAttempt(currentExamId);
            setCandidate(res.candidate);
          } catch (e) {
            setCandidate({
              id: `cand-${user.username}-${currentExamId.substring(0, 4)}`,
              user_id: user.id,
              exam_id: currentExamId,
              status: 'PRESENT',
              roll_number: 'DEMO-ROLL'
            });
          }
        } else {
          setActiveTab('ONLINE');
          if (user.role === 'candidate') {
            const paperRes = await examsApi.getMyPaper(currentExamId);
            setQuestions(paperRes.questions || []);
            setCandidate(paperRes.candidate);
            if (!paperRes.questions || paperRes.questions.length === 0) {
              showToast('warning', 'Paper Not Allocated', 'Your question paper set has not been allocated by the administrator yet.');
            }
          } else {
            const qData = await questionsApi.getQuestions(currentExamId).catch(() => ({ questions: [] }));
            setQuestions(qData.questions || []);
            try {
              const res = await examsApi.getCandidateAttempt(currentExamId);
              setCandidate(res.candidate);
            } catch (e) {
              setCandidate({
                id: `cand-${user.username}-${currentExamId.substring(0, 4)}`,
                user_id: user.id,
                exam_id: currentExamId,
                status: 'PRESENT',
                roll_number: 'DEMO-ROLL'
              });
            }
          }
        }
      } catch (err) {
        showToast('danger', 'Failed to load exam data', err.message);
      } finally {
        setLoading(false);
        setCandidateLoading(false);
      }
    }
    loadData();
  }, [currentExamId, user]);

  // Timer timestamp-based calculations
  useEffect(() => {
    if (!secureMode.hasStarted || secureMode.isTerminated || submittedSuccess || !currentExam) return;

    const durationMs = currentExam.duration_minutes * 60 * 1000;
    // Base startTime on exam's updated_at (which was recorded when status set to ACTIVE)
    const startTime = new Date(currentExam.updated_at).getTime();
    const endTime = startTime + durationMs;

    const updateTimer = () => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((endTime - now) / 1000));
      setTimeLeft(diff);

      if (diff <= 0) {
        clearInterval(timerInterval);
        handleSubmitExam();
      }
    };

    updateTimer();
    const timerInterval = setInterval(updateTimer, 1000);

    return () => clearInterval(timerInterval);
  }, [secureMode.hasStarted, secureMode.isTerminated, submittedSuccess, currentExam]);

  // Format seconds to HH:MM:SS
  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Online CBT Answer Selection
  const handleSelectOption = (questionId, optionLetter) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        question_id: questionId,
        answer: optionLetter,
        time_taken_seconds: 45 + Math.floor(Math.random() * 30)
      }
    }));
  };

  const toggleMarkReview = (questionId) => {
    setMarkedReview((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  // Submit Online Exam Answers
  const handleSubmitExam = async () => {
    if (questions.length === 0 || !candidate) return;

    const answerPayload = questions.map((q) => {
      const saved = answers[q.id];
      return {
        question_id: q.id,
        answer: saved ? saved.answer : 'A',
        time_taken_seconds: saved ? saved.time_taken_seconds : 30
      };
    });

    setSubmitting(true);
    try {
      await examsApi.submit(currentExamId, {
        candidate_id: candidate.id,
        answers: answerPayload
      });
      setSubmittedSuccess(true);
      showToast('success', 'Exam Submitted', 'Responses recorded and timestamped in cryptographic audit log');

      // Exit fullscreen mode on complete
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (err) {
      showToast('danger', 'Submission Failed', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Offline: Register Answer Sheet
  const handleRegisterSheet = async (e) => {
    e.preventDefault();
    try {
      const res = await answersheetsApi.register({
        exam_id: currentExamId,
        candidate_id: sheetFormData.candidate_id,
        metadata: { seat_number: sheetFormData.seat_number }
      });
      showToast('success', 'Physical Sheet Registered', `Barcode ${res.barcode} generated`);
      setRegisteredSheets((prev) => [
        {
          id: res.id,
          barcode: res.barcode,
          status: 'REGISTERED',
          candidate_id: sheetFormData.candidate_id,
          registered_at: new Date().toISOString()
        },
        ...prev
      ]);
      setShowRegisterSheetModal(false);
    } catch (err) {
      showToast('danger', 'Registration Failed', err.message);
    }
  };

  // Offline: Scan & Ingest
  const handleScanSheet = async (sheetId) => {
    try {
      const res = await answersheetsApi.scan(sheetId, {
        scan_url: `https://vault.examshield.gov/scans/${sheetId}.pdf`,
        verified_by: user?.username || 'center_admin1'
      });
      showToast('success', 'Sheet Scanned & Verified', 'Optical scan ingested into secure depository');
      setRegisteredSheets((prev) =>
        prev.map((s) => (s.id === sheetId ? { ...s, status: 'SCANNED', scan_url: res.scan_url } : s))
      );
    } catch (err) {
      showToast('danger', 'Scan Failed', err.message);
    }
  };

  const currentQ = questions[currentQIndex];
  const isExpelled = candidate?.status === 'EXPELLED' || secureMode.isTerminated;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Terminal size={24} style={{ color: 'var(--accent-cyan)' }} />
            Examination Execution Deck
          </h1>
          <p style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
            Secure execution for <strong>Online CBT</strong> and <strong>Offline Physical Sheets</strong>.
          </p>
        </div>

        {/* Exam Picker */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>TARGET EXAM:</span>
          <select
            className="form-select"
            value={currentExamId}
            onChange={(e) => {
              setCurrentExamId(e.target.value);
            }}
            disabled={secureMode.hasStarted && !isExpelled && !submittedSuccess}
            style={{ width: '280px', fontSize: '0.8rem' }}
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                [{ex.mode}] {ex.title} ({ex.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mode Tabs */}
      {!secureMode.hasStarted && (
        <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.5rem' }}>
          <button
            className={`btn ${activeTab === 'ONLINE' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('ONLINE')}
            disabled={currentExam?.mode === 'OFFLINE'}
          >
            <span>Online CBT Testing Terminal</span>
          </button>
          <button
            className={`btn ${activeTab === 'OFFLINE' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('OFFLINE')}
            disabled={currentExam?.mode === 'ONLINE'}
          >
            <span>Offline Physical Sheet Ingestion</span>
          </button>
        </div>
      )}

      {/* TAB 1: ONLINE CBT TERMINAL */}
      {activeTab === 'ONLINE' && (
        <div ref={examContainerRef} style={{ background: 'var(--bg-primary)', width: '100%', height: '100%', position: 'relative' }}>
          
          {/* Security Banner (Header of CBT Session) */}
          {secureMode.hasStarted && !submittedSuccess && !isExpelled && (
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(239, 68, 68, 0.15) 0%, rgba(56, 189, 248, 0.15) 50%, rgba(239, 68, 68, 0.15) 100%)',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                borderRadius: '6px',
                padding: '0.5rem 1rem',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.8rem',
                fontWeight: 700
              }}
            >
              <span style={{ color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Lock size={14} /> SECURE EXAM MODE ACTIVE
              </span>
              <span style={{ color: secureMode.isFullscreen ? 'var(--status-success)' : 'var(--status-danger)' }}>
                FULLSCREEN: {secureMode.isFullscreen ? 'ACTIVE' : 'INACTIVE'}
              </span>
              <span style={{ color: secureMode.violationsCount > 0 ? 'var(--status-warning)' : 'var(--text-secondary)' }}>
                VIOLATIONS: {secureMode.violationsCount} / {MAX_VIOLATIONS}
              </span>
            </div>
          )}

          {/* 1. GATED / TERMINATED BLOCK */}
          {isExpelled ? (
            <div
              className="card"
              style={{
                textAlign: 'center',
                padding: '4rem 2rem',
                border: '2px solid var(--status-danger)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '1.25rem',
                boxShadow: 'var(--shadow-glow-danger)'
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: 'var(--status-danger-bg)',
                  color: 'var(--status-danger)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <ShieldAlert size={36} />
              </div>
              <h2 style={{ color: 'var(--status-danger)', fontSize: '1.5rem', fontWeight: 800 }}>
                EXAMINATION TERMINATED
              </h2>
              <p style={{ maxWidth: '480px', fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                Your exam session has been automatically locked and terminated. The maximum threshold of <strong>{MAX_VIOLATIONS} security violations</strong> was reached.
              </p>
              <div
                style={{
                  background: 'rgba(0, 0, 0, 0.4)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  padding: '0.75rem 1.5rem',
                  fontSize: '0.78rem',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-muted)'
                }}
              >
                Status: LOCKED_EXPELLED | Incident: {secureMode.lastViolationReason || 'TAB_SWITCH'}
              </div>
            </div>
          ) : !secureMode.hasStarted && !submittedSuccess ? (
            /* 2. GATEWAY CONFIRMATION START SCREEN */
            <div
              className="card"
              style={{
                padding: '2rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.5rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    padding: '0.5rem',
                    borderRadius: '8px',
                    background: 'var(--accent-cyan-bg)',
                    color: 'var(--accent-cyan)'
                  }}
                >
                  <Lock size={24} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Confirm Examination Launch</h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Prepare to initialize Secure Browser Environment.
                  </p>
                </div>
              </div>

              <div
                style={{
                  background: 'rgba(0, 0, 0, 0.35)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '1.25rem',
                  fontSize: '0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}
              >
                <div style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>Mandatory Security Requirements:</div>
                <ul style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <li>
                    <strong>Fullscreen Protocol:</strong> The exam will request full screen. Exiting fullscreen freezes the interface.
                  </li>
                  <li>
                    <strong>Window Focus Tracking:</strong> Switching tabs, minimization, or alt-tabbing triggers security warnings.
                  </li>
                  <li>
                    <strong>Input Restrictions:</strong> Copy, paste, right-click, select-all, and common developer keys (F12/Ctrl+U) are locked out.
                  </li>
                  <li>
                    <strong>Expulsion Threshold:</strong> Exceeding <strong>{MAX_VIOLATIONS} violations</strong> terminates and locks the attempt immediately.
                  </li>
                </ul>
              </div>

              {secureMode.fullscreenError && (
                <div
                  style={{
                    background: 'var(--status-danger-bg)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: '6px',
                    padding: '0.65rem 0.85rem',
                    color: 'var(--status-danger)',
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{secureMode.fullscreenError}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                {user?.role !== 'candidate' && (
                  <button
                    className="btn btn-secondary"
                    onClick={() => secureMode.startSecureExam(examContainerRef.current, true)}
                    style={{ padding: '0.7rem 1.5rem' }}
                  >
                    Bypass Fullscreen (Demo Mode)
                  </button>
                )}
                <button
                  className="btn btn-primary"
                  onClick={() => secureMode.startSecureExam(examContainerRef.current)}
                  style={{ padding: '0.7rem 1.5rem', boxShadow: 'var(--shadow-glow-cyan)' }}
                >
                  <Play size={16} />
                  <span>Launch Secure Examination</span>
                </button>
              </div>
            </div>
          ) : (
            /* 3. ACTIVE EXAMINATION SCREEN */
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '1.25rem', alignItems: 'start', position: 'relative' }}>
              
              {/* Force Fullscreen Restoration Overlay */}
              {!secureMode.isFullscreen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(7, 11, 20, 0.96)',
                    backdropFilter: 'blur(10px)',
                    zIndex: 999,
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '1.5rem',
                    padding: '2rem',
                    textAlign: 'center',
                    border: '2px dashed var(--status-danger)'
                  }}
                >
                  <div
                    style={{
                      width: '60px',
                      height: '60px',
                      borderRadius: '50%',
                      background: 'var(--status-danger-bg)',
                      color: 'var(--status-danger)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <ShieldAlert size={32} />
                  </div>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Fullscreen Exited
                  </h2>
                  <p style={{ maxWidth: '420px', color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: '1.5' }}>
                    Secure Exam Mode requires fullscreen active. Leaving fullscreen triggers a security warning. Return to fullscreen immediately.
                  </p>
                  
                  {secureMode.fullscreenError && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--status-danger)' }}>
                      {secureMode.fullscreenError}
                    </span>
                  )}

                  <button
                    className="btn btn-primary"
                    onClick={secureMode.restoreFullscreen}
                    style={{ padding: '0.65rem 1.5rem', boxShadow: 'var(--shadow-glow-cyan)' }}
                  >
                    <RotateCcw size={14} />
                    <span>Return to Fullscreen</span>
                  </button>
                </div>
              )}

              {/* Main CBT Panels */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {submittedSuccess ? (
                  <div
                    className="card"
                    style={{
                      textAlign: 'center',
                      padding: '3rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '1rem'
                    }}
                  >
                    <div
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        background: 'var(--status-success-bg)',
                        color: 'var(--status-success)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <CheckCircle2 size={32} />
                    </div>
                    <h2>Online Examination Submitted</h2>
                    <p style={{ maxWidth: '420px', fontSize: '0.85rem' }}>
                      Your answers have been cryptographically sealed and written to the immutable audit trail. Ready for Post-Exam Anomaly Detection.
                    </p>
                  </div>
                ) : questions.length === 0 ? (
                  <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                    No questions available for this exam.
                  </div>
                ) : (
                  <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {/* Question Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span className="badge badge-cyan" style={{ fontSize: '0.85rem' }}>
                          QUESTION {currentQIndex + 1} OF {questions.length}
                        </span>
                        <span className="badge badge-purple">{currentQ.type}</span>
                      </div>

                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Marks: <strong style={{ color: 'var(--text-primary)' }}>+{currentQ.marks}</strong>
                        {currentQ.negative_marks > 0 && <span style={{ color: 'var(--status-danger)' }}> / -{currentQ.negative_marks}</span>}
                      </div>
                    </div>

                    {/* Question Content */}
                    <div style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: '1.5' }}>
                      {currentQ.content}
                    </div>

                    {/* Options Selection */}
                    {currentQ.options && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {(Array.isArray(currentQ.options) ? currentQ.options : (typeof currentQ.options === 'string' ? JSON.parse(currentQ.options) : [])).map((opt, idx) => {
                          const letter = String.fromCharCode(65 + idx);
                          const isSelected = answers[currentQ.id]?.answer === letter;

                          return (
                            <div
                              key={idx}
                              onClick={() => handleSelectOption(currentQ.id, letter)}
                              style={{
                                background: isSelected ? 'var(--accent-cyan-bg)' : 'var(--bg-secondary)',
                                border: isSelected ? '1.5px solid var(--accent-cyan)' : '1px solid var(--border-subtle)',
                                borderRadius: '8px',
                                padding: '0.85rem 1rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                                cursor: 'pointer',
                                transition: 'all var(--transition-fast)'
                              }}
                            >
                              <div
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  borderRadius: '50%',
                                  background: isSelected ? 'var(--accent-cyan)' : 'rgba(0, 0, 0, 0.4)',
                                  color: isSelected ? '#000000' : 'var(--text-secondary)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 800,
                                  fontSize: '0.75rem'
                                }}
                              >
                                {letter}
                              </div>
                              <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{opt}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Bottom Navigation Buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: '1rem' }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => toggleMarkReview(currentQ.id)}
                      >
                        {markedReview.has(currentQ.id) ? 'Unmark Review' : 'Mark for Review'}
                      </button>

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setCurrentQIndex(Math.max(0, currentQIndex - 1))}
                          disabled={currentQIndex === 0}
                        >
                          Previous
                        </button>
                        {currentQIndex < questions.length - 1 ? (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => setCurrentQIndex(currentQIndex + 1)}
                          >
                            Next Question
                          </button>
                        ) : (
                          <button
                            className="btn btn-success btn-sm"
                            onClick={handleSubmitExam}
                            disabled={submitting}
                          >
                            <Send size={14} /> Submit Examination
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Question Navigation Matrix */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <Card title="Testing Control Board" icon={Clock}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div
                      style={{
                        background: 'rgba(0, 0, 0, 0.4)',
                        borderRadius: '6px',
                        padding: '0.65rem',
                        textAlign: 'center',
                        border: '1px solid var(--border-subtle)'
                      }}
                    >
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TIME REMAINING</div>
                      <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                        {formatTime(timeLeft)}
                      </div>
                    </div>

                    {/* Navigator Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.35rem' }}>
                      {questions.map((q, idx) => {
                        const isAnswered = !!answers[q.id];
                        const isReview = markedReview.has(q.id);
                        const isCurrent = currentQIndex === idx;

                        let bg = 'var(--bg-secondary)';
                        let border = 'var(--border-subtle)';
                        let color = 'var(--text-secondary)';

                        if (isAnswered) {
                          bg = 'var(--status-success-bg)';
                          border = 'var(--status-success)';
                          color = 'var(--status-success)';
                        }
                        if (isReview) {
                          bg = 'var(--status-warning-bg)';
                          border = 'var(--status-warning)';
                          color = 'var(--status-warning)';
                        }
                        if (isCurrent) {
                          border = 'var(--accent-cyan)';
                        }

                        return (
                          <button
                            key={q.id || idx}
                            onClick={() => setCurrentQIndex(idx)}
                            style={{
                              background: bg,
                              border: `1px solid ${border}`,
                              borderRadius: '4px',
                              padding: '0.4rem 0',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              color,
                              cursor: 'pointer'
                            }}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'var(--status-success)' }} />
                        <span>Answered ({Object.keys(answers).length})</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'var(--status-warning)' }} />
                        <span>Marked Review ({markedReview.size})</span>
                      </div>
                    </div>

                    <button
                      className="btn btn-primary w-full"
                      onClick={handleSubmitExam}
                      disabled={submitting}
                    >
                      <Send size={14} /> Final Submit
                    </button>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OFFLINE PHYSICAL SHEET INGESTION */}
      {activeTab === 'OFFLINE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.12) 0%, rgba(139, 92, 246, 0.05) 100%)',
              border: '1px solid rgba(168, 85, 247, 0.3)',
              borderRadius: '8px',
              padding: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem'
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--status-purple)' }}>
                PHYSICAL PEN-AND-PAPER EXAMINATION DEPOSITORY
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Register serialized physical sheets, bind candidate seats, and record optical scan uploads into the secure ledger.
              </div>
            </div>

            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowRegisterSheetModal(true)}
            >
              <QrCode size={14} /> Register Physical Answer Sheet
            </button>
          </div>

          {/* Registered Sheets Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '1rem'
            }}
          >
            {registeredSheets.map((sheet) => (
              <BarcodePreview
                key={sheet.id}
                sheet={sheet}
                onScan={handleScanSheet}
              />
            ))}

            {registeredSheets.length === 0 && (
              <div
                style={{
                  gridColumn: '1 / -1',
                  background: 'var(--bg-card)',
                  border: '1px dashed var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '3rem',
                  textAlign: 'center',
                  color: 'var(--text-muted)'
                }}
              >
                <FileCheck size={36} style={{ margin: '0 auto 0.75rem', color: 'var(--text-muted)' }} />
                <div style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>No Physical Sheets Ingested Yet</div>
                <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  Click "Register Physical Answer Sheet" to simulate offline barcode assignment.
                </div>
              </div>
            )}
          </div>

          {/* Register Sheet Modal */}
          <Modal
            isOpen={showRegisterSheetModal}
            onClose={() => setShowRegisterSheetModal(false)}
            title="Register Physical Answer Sheet Barcode"
            footer={
              <>
                <button className="btn btn-secondary" onClick={() => setShowRegisterSheetModal(false)}>
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleRegisterSheet}>
                  Generate Serial Barcode
                </button>
              </>
            }
          >
            <form onSubmit={handleRegisterSheet} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="form-group">
                <label className="form-label">Candidate Roll Number / ID</label>
                <input
                  type="text"
                  className="form-input"
                  value={sheetFormData.candidate_id}
                  onChange={(e) => setSheetFormData({ ...sheetFormData, candidate_id: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Hall / Seat Number</label>
                <input
                  type="text"
                  className="form-input"
                  value={sheetFormData.seat_number}
                  onChange={(e) => setSheetFormData({ ...sheetFormData, seat_number: e.target.value })}
                  required
                />
              </div>
            </form>
          </Modal>
        </div>
      )}
    </div>
  );
}
