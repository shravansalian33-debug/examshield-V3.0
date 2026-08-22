import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { DemoGuideBar } from './components/layout/DemoGuideBar';
import { LoginView } from './views/LoginView';
import { DashboardView } from './views/DashboardView';
import { ExamsView } from './views/ExamsView';
import { ExamDetailView } from './views/ExamDetailView';
import { SecurePaperView } from './views/SecurePaperView';
import { ExecutionView } from './views/ExecutionView';
import { InvigilatorView } from './views/InvigilatorView';
import { AnomalyCenterView } from './views/AnomalyCenterView';
import { AuditTrailView } from './views/AuditTrailView';
import { RefreshCw } from 'lucide-react';

export function App() {
  const { user, loading } = useAuth();
  const [currentView, setCurrentView] = useState('dashboard');
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [selectedPaperId, setSelectedPaperId] = useState(null);

  // Auto-redirect user based on their role
  useEffect(() => {
    if (user) {
      if (user.role === 'admin') {
        setCurrentView('dashboard');
      } else if (user.role === 'central_admin') {
        setCurrentView('exams');
      } else if (user.role === 'invigilator') {
        setCurrentView('invigilator');
      } else if (user.role === 'candidate') {
        setCurrentView('execution');
      }
    }
  }, [user]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: '0.75rem' }}>
        <RefreshCw size={28} className="spin" style={{ color: 'var(--accent-cyan)' }} />
        <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-secondary)' }}>
          Connecting to ExamShield Security Gateway...
        </span>
      </div>
    );
  }

  // Not authenticated -> show Login / Gateway
  if (!user) {
    return <LoginView />;
  }

  const handleSelectExam = (examId) => {
    setSelectedExamId(examId);
  };

  const handleBackToExams = () => {
    setSelectedExamId(null);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Header */}
      <Header currentView={currentView} setCurrentView={setCurrentView} />

      {/* 1-Click Judge Story Flow Bar */}
      <DemoGuideBar currentView={currentView} setCurrentView={setCurrentView} />

      {/* Body: Sidebar + Main Content Deck */}
      <div style={{ display: 'flex', flex: 1, position: 'relative' }}>
        <Sidebar currentView={currentView} setCurrentView={setCurrentView} />

        <main style={{ flex: 1, minWidth: 0, overflowY: 'auto', background: 'var(--bg-primary)' }}>
          {currentView === 'dashboard' && (
            <DashboardView
              setCurrentView={setCurrentView}
              setSelectedExamId={setSelectedExamId}
            />
          )}

          {currentView === 'exams' && (
            selectedExamId ? (
              <ExamDetailView
                examId={selectedExamId}
                onBack={handleBackToExams}
                setCurrentView={setCurrentView}
                setSelectedPaperId={setSelectedPaperId}
              />
            ) : (
              <ExamsView
                onSelectExam={handleSelectExam}
                setCurrentView={setCurrentView}
              />
            )
          )}

          {currentView === 'papers' && (
            <SecurePaperView initialPaperId={selectedPaperId} />
          )}

          {currentView === 'execution' && (
            <ExecutionView selectedExamId={selectedExamId} />
          )}

          {currentView === 'invigilator' && (
            <InvigilatorView />
          )}

          {currentView === 'anomalies' && (
            <AnomalyCenterView selectedExamId={selectedExamId} />
          )}

          {currentView === 'audit' && (
            <AuditTrailView selectedExamId={selectedExamId} />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
