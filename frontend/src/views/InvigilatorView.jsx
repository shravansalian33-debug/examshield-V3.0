import React, { useState, useEffect } from 'react';
import {
  Shield,
  KeyRound,
  Users,
  AlertTriangle,
  Play,
  CheckCircle,
  XCircle,
  RefreshCw,
  Clock,
  Eye,
  Info,
  Laptop
} from 'lucide-react';
import { examsApi } from '../api/exams';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { useNotification } from '../context/NotificationContext';

export function InvigilatorView() {
  const [exams, setExams] = useState([]);
  const [selectedExam, setSelectedExam] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [violations, setViolations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [monitoringActive, setMonitoringActive] = useState(false);
  const { showToast } = useNotification();

  // Load active or published exams
  useEffect(() => {
    async function loadExams() {
      try {
        const res = await examsApi.list();
        // Show published and active exams for launch/monitoring
        setExams(res.exams || []);
      } catch (err) {
        showToast('danger', 'Failed to load exams', err.message);
      }
    }
    loadExams();
  }, []);

  // Polling for live telemetry when monitoring is active
  useEffect(() => {
    let interval;
    if (monitoringActive && selectedExam) {
      const fetchTelemetry = async () => {
        try {
          const [candRes, violRes] = await Promise.all([
            examsApi.getCandidates(selectedExam.id),
            examsApi.getViolations(selectedExam.id, '')
          ]);
          setCandidates(candRes.candidates || []);
          setViolations(violRes.violations || []);
        } catch (err) {
          console.warn('Failed to poll telemetry:', err.message);
        }
      };

      fetchTelemetry(); // initial run
      interval = setInterval(fetchTelemetry, 3000); // Poll every 3s
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [monitoringActive, selectedExam]);

  const handleSelectExam = (exam) => {
    setSelectedExam(exam);
    setOtpCode('');
    setIsVerified(false);
    setMonitoringActive(false);
    setCandidates([]);
    setViolations([]);
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (!otpCode || otpCode.length !== 6) {
      showToast('warning', 'Invalid OTP', 'OTP must be a 6-digit code');
      return;
    }

    setLoading(true);
    try {
      const res = await examsApi.verifyOTP(selectedExam.id, otpCode);
      if (res && res.valid) {
        showToast('success', 'OTP Verified', res.message);
        setIsVerified(true);
        setMonitoringActive(true);

        // If exam was PUBLISHED, start it
        if (selectedExam.status === 'PUBLISHED') {
          await examsApi.start(selectedExam.id);
          showToast('success', 'Exam Launched', 'The examination is now active for candidates.');
          // Update selected exam status
          setSelectedExam(prev => ({ ...prev, status: 'ACTIVE' }));
        }
      } else {
        showToast('danger', 'Verification Failed', res.message || 'Invalid OTP code.');
      }
    } catch (err) {
      showToast('danger', 'Verification Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  // Helper to count metrics
  const totalCandidates = candidates.length;
  const expelledCount = candidates.filter(c => c.status === 'EXPELLED').length;
  const activeCount = candidates.filter(c => c.status === 'PRESENT').length;

  return (
    <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield style={{ color: 'var(--accent-cyan)' }} /> Invigilator Control Room
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Authorize exam execution via OTP verification and track live telemetry.
          </p>
        </div>
      </div>

      {!selectedExam ? (
        /* List of Exams */
        <Card title="Select Examination to Monitor">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
            {exams.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No exams configured in system.</p>
            ) : (
              exams.map(ex => (
                <div
                  key={ex.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '1rem',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onClick={() => handleSelectExam(ex)}
                  onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent-cyan)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-subtle)'}
                >
                  <div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{ex.title}</h3>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      Mode: {ex.mode} | Duration: {ex.duration_minutes} mins
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{
                      padding: '0.25rem 0.6rem',
                      borderRadius: '4px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: ex.status === 'ACTIVE' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                      color: ex.status === 'ACTIVE' ? 'var(--status-success)' : 'var(--status-warning)'
                    }}>
                      {ex.status}
                    </span>
                    <button className="btn btn-secondary btn-sm">Select</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      ) : !isVerified ? (
        /* OTP Verification Screen */
        <div style={{ maxWidth: '480px', margin: '2rem auto', width: '100%' }}>
          <Card title="Exam Security Authorization Required">
            <form onSubmit={handleVerifyOTP} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', background: 'var(--bg-secondary)', borderRadius: '6px' }}>
                <Info size={20} style={{ color: 'var(--accent-cyan)' }} />
                <div style={{ fontSize: '0.8rem' }}>
                  <strong>Selected Exam:</strong> {selectedExam.title}<br />
                  <span style={{ color: 'var(--text-muted)' }}>Status: {selectedExam.status}</span>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                  ENTER 6-DIGIT SECURITY OTP CODE
                </label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="000000"
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    style={{
                      flex: 1,
                      padding: '0.75rem',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '6px',
                      color: 'var(--text-primary)',
                      fontSize: '1.25rem',
                      letterSpacing: '0.4em',
                      textAlign: 'center',
                      fontWeight: 700
                    }}
                  />
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                  OTP is generated by the Main Admin and provided directly to the Invigilator.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setSelectedExam(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading || otpCode.length !== 6}>
                  {loading ? <RefreshCw size={14} className="spin" /> : <KeyRound size={14} />} Authorize Launch
                </button>
              </div>
            </form>
          </Card>
        </div>
      ) : (
        /* Active Live Monitoring Dashboard */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Active Exam Status Bar */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.15) 0%, rgba(15, 23, 42, 0.4) 100%)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            borderRadius: '10px',
            padding: '1rem 1.25rem'
          }}>
            <div>
              <span className="badge badge-success" style={{ fontSize: '0.65rem', padding: '0.2rem 0.5rem', fontWeight: 800 }}>
                LIVE MONITORING ACTIVE
              </span>
              <h2 style={{ fontSize: '1.2rem', marginTop: '0.5rem' }}>{selectedExam.title}</h2>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => setSelectedExam(null)}>
              Exit Monitor
            </button>
          </div>

          {/* Quick Metrics Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ padding: '0.5rem', background: 'rgba(56, 189, 248, 0.1)', borderRadius: '6px', color: 'var(--accent-cyan)' }}>
                <Users size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>TOTAL CANDIDATES</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalCandidates}</div>
              </div>
            </div>

            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ padding: '0.5rem', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '6px', color: 'var(--status-success)' }}>
                <Play size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ACTIVE TEST TAKERS</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{activeCount}</div>
              </div>
            </div>

            <div style={{
              background: expelledCount > 0 ? 'rgba(239, 68, 68, 0.05)' : 'var(--bg-secondary)',
              border: expelledCount > 0 ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              transition: 'all 0.3s'
            }}>
              <div style={{
                padding: '0.5rem',
                background: expelledCount > 0 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.1)',
                borderRadius: '6px',
                color: 'var(--status-danger)'
              }}>
                <XCircle size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>EXPELLED / TERMINATED</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: expelledCount > 0 ? 'var(--status-danger)' : 'inherit' }}>
                  {expelledCount}
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
            {/* Candidates Telemetry Status Table */}
            <Card title="Candidate Activity Feed">
              <div style={{ overflowX: 'auto', marginTop: '0.75rem' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Roll Number</th>
                      <th>Name</th>
                      <th>Paper Allocation</th>
                      <th>Security Status</th>
                      <th>Infractions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                          Waiting for candidates to initialize secure exams...
                        </td>
                      </tr>
                    ) : (
                      candidates.map(cand => (
                        <tr key={cand.id} style={{
                          background: cand.status === 'EXPELLED' ? 'rgba(239, 68, 68, 0.03)' : 'transparent'
                        }}>
                          <td style={{ fontWeight: 'bold' }}>{cand.roll_number || 'N/A'}</td>
                          <td>
                            <div>{cand.full_name || cand.username}</div>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{cand.email}</span>
                          </td>
                          <td>
                            <span className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>
                              {cand.allocated_set || 'Unallocated'}
                            </span>
                          </td>
                          <td>
                            {cand.status === 'EXPELLED' ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--status-danger)', fontWeight: 700, fontSize: '0.8rem' }}>
                                <XCircle size={14} /> TERMINATED (Expelled)
                              </span>
                            ) : cand.status === 'PRESENT' ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--status-success)', fontWeight: 700, fontSize: '0.8rem' }}>
                                <Clock size={14} className="spin-slow" /> ACTIVE IN EXAM
                              </span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>REGISTERED</span>
                            )}
                          </td>
                          <td>
                            <span style={{
                              fontWeight: 700,
                              color: cand.violation_count > 0 ? 'var(--status-danger)' : 'var(--status-success)'
                            }}>
                              {cand.violation_count}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Live Security Log Feed */}
            <Card title="Live Incident Logs" headerBadge="Telemetry Feed">
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                maxHeight: '400px',
                overflowY: 'auto',
                paddingRight: '0.25rem',
                marginTop: '0.75rem'
              }}>
                {violations.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    <Laptop size={28} style={{ display: 'block', margin: '0.5rem auto', color: 'var(--border-subtle)' }} />
                    <span style={{ fontSize: '0.8rem' }}>No security violations logged yet.</span>
                  </div>
                ) : (
                  [...violations].reverse().map(viol => {
                    const cand = candidates.find(c => c.id === viol.candidate_id);
                    const name = cand ? (cand.full_name || cand.username) : 'Candidate';
                    return (
                      <div
                        key={viol.id}
                        style={{
                          padding: '0.75rem',
                          background: 'rgba(239, 68, 68, 0.05)',
                          border: '1px solid rgba(239, 68, 68, 0.25)',
                          borderRadius: '6px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.25rem',
                          animation: 'pulse-subtle 2s infinite'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, color: 'var(--status-danger)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <AlertTriangle size={12} /> {viol.violation_type}
                          </span>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                            {new Date(viol.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                          {name} ({cand?.roll_number})
                        </div>
                        <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.2)', padding: '0.25rem', borderRadius: '4px', marginTop: '0.25rem' }}>
                          Action: Immediate expulsion triggered (1 strike).
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
