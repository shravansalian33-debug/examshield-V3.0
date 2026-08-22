import React, { useState } from 'react';
import { Play, ChevronRight, CheckCircle2, Sparkles, HelpCircle, Shield, Award } from 'lucide-react';
import { useAuth, DEMO_USERS } from '../../context/AuthContext';

export const DEMO_STEPS = [
  {
    step: 1,
    title: '1. Subject Upload',
    desc: 'Central Admin isolated encrypted upload',
    targetView: 'exams',
    role: 'central_admin'
  },
  {
    step: 2,
    title: '2. Paper Shuffling',
    desc: 'Assemble 4 paper sets (SET A-D)',
    targetView: 'exams',
    role: 'admin'
  },
  {
    step: 3,
    title: '3. Student Allocation',
    desc: 'Round-robin set distribution',
    targetView: 'exams',
    role: 'admin'
  },
  {
    step: 4,
    title: '4. Invigilator OTP',
    desc: 'Generate launch gateway OTP',
    targetView: 'exams',
    role: 'admin'
  },
  {
    step: 5,
    title: '5. Launch Gateway',
    desc: 'Invigilator verifies OTP & monitors',
    targetView: 'invigilator',
    role: 'invigilator'
  },
  {
    step: 6,
    title: '6. CBT Execution',
    desc: 'Strict 1-strike fullscreen cbt',
    targetView: 'execution',
    role: 'candidate'
  },
  {
    step: 7,
    title: '7. Live Telemetry',
    desc: 'Real-time violation tracking',
    targetView: 'invigilator',
    role: 'invigilator'
  },
  {
    step: 8,
    title: '8. Audit Ledger',
    desc: 'Cryptographic SHA-256 ledger trace',
    targetView: 'audit',
    role: 'admin'
  }
];

export function DemoGuideBar({ currentView, setCurrentView }) {
  const { user, switchRole } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const handleStepClick = async (stepItem) => {
    // If step requires role switch and user isn't in that role, auto-switch
    if (stepItem.role && user?.role !== stepItem.role) {
      const targetUser = DEMO_USERS.find((u) => u.role === stepItem.role) || DEMO_USERS[0];
      await switchRole(targetUser);
    }
    setCurrentView(stepItem.targetView);
  };

  return (
    <div
      style={{
        background: 'linear-gradient(90deg, #091326 0%, #0d1a36 50%, #091326 100%)',
        borderBottom: '1px solid rgba(56, 189, 248, 0.25)',
        padding: collapsed ? '0.35rem 1rem' : '0.5rem 1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem',
        zIndex: 90
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        <div
          style={{
            background: 'var(--accent-cyan-bg)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: '4px',
            padding: '0.2rem 0.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            fontSize: '0.72rem',
            fontWeight: 800,
            color: 'var(--accent-cyan)',
            letterSpacing: '0.05em'
          }}
        >
          <Sparkles size={13} />
          <span>HACKATHON DEMO TOUR</span>
        </div>

        <button
          onClick={() => setCollapsed(!collapsed)}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem' }}
        >
          {collapsed ? 'Show Story Steps ▼' : 'Hide ▲'}
        </button>
      </div>

      {!collapsed && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          {DEMO_STEPS.map((s) => {
            const isCurrent = currentView === s.targetView;
            return (
              <button
                key={s.step}
                onClick={() => handleStepClick(s)}
                className={`btn btn-sm ${isCurrent ? 'btn-primary' : 'btn-secondary'}`}
                style={{
                  fontSize: '0.72rem',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '6px',
                  boxShadow: isCurrent ? '0 0 10px rgba(56, 189, 248, 0.4)' : 'none'
                }}
                title={s.desc}
              >
                <span>{s.title}</span>
              </button>
            );
          })}
        </div>
      )}

      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
        Active: <span style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{user?.role?.toUpperCase()}</span>
      </div>
    </div>
  );
}
