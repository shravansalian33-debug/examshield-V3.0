import React from 'react';
import {
  LayoutDashboard,
  FolderLock,
  FileKey2,
  Terminal,
  AlertTriangle,
  History,
  ShieldAlert,
  Server
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Sidebar({ currentView, setCurrentView }) {
  const { user } = useAuth();
  const isAdminOrExaminer = user?.role === 'admin' || user?.role === 'examiner';

  const navItems = [
    {
      id: 'dashboard',
      label: 'Security Dashboard',
      icon: LayoutDashboard,
      roles: ['admin', 'examiner', 'center_admin', 'candidate']
    },
    {
      id: 'exams',
      label: 'Exams & Vault',
      icon: FolderLock,
      roles: ['admin', 'examiner', 'center_admin', 'candidate']
    },
    {
      id: 'papers',
      label: 'Paper Traceability',
      icon: FileKey2,
      roles: ['admin', 'examiner', 'center_admin']
    },
    {
      id: 'execution',
      label: 'Exam Execution',
      icon: Terminal,
      roles: ['admin', 'examiner', 'center_admin', 'candidate']
    },
    {
      id: 'anomalies',
      label: 'Anomaly Center',
      icon: ShieldAlert,
      badge: 'DETECTOR',
      badgeColor: 'danger',
      roles: ['admin', 'examiner']
    },
    {
      id: 'audit',
      label: 'Audit Ledger',
      icon: History,
      badge: 'CHAIN',
      badgeColor: 'cyan',
      roles: ['admin', 'examiner']
    }
  ];

  return (
    <aside
      style={{
        width: '240px',
        background: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '1.25rem 0.75rem',
        flexShrink: 0
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <div
          style={{
            padding: '0.25rem 0.75rem',
            fontSize: '0.68rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: 'var(--text-muted)'
          }}
        >
          CONTROL ROOM MODULES
        </div>

        {navItems
          .filter((item) => !item.roles || item.roles.includes(user?.role || 'candidate'))
          .map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;

            return (
              <button
                key={item.id}
                onClick={() => setCurrentView(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  background: isActive
                    ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.15) 0%, rgba(2, 132, 199, 0.08) 100%)'
                    : 'transparent',
                  border: isActive ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid transparent',
                  color: isActive ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontWeight: isActive ? 700 : 600,
                  fontSize: '0.875rem',
                  transition: 'all var(--transition-fast)',
                  textAlign: 'left'
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'var(--bg-card)';
                    e.currentTarget.style.color = 'var(--text-primary)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--text-secondary)';
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <Icon size={18} style={{ color: isActive ? 'var(--accent-cyan)' : 'inherit' }} />
                  <span>{item.label}</span>
                </div>

                {item.badge && (
                  <span
                    className={`badge badge-${item.badgeColor}`}
                    style={{ fontSize: '0.6rem', padding: '0.15rem 0.4rem' }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {/* System Infrastructure Telemetry Footer */}
      <div
        style={{
          background: 'rgba(0, 0, 0, 0.35)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
          padding: '0.75rem',
          fontSize: '0.72rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.35rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Server size={12} /> BACKEND NODE
          </span>
          <span style={{ color: 'var(--status-success)', fontWeight: 700 }}>PORT 3000</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ color: 'var(--text-muted)' }}>STORAGE</span>
          <span className="font-mono">SQLITE WAL</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ color: 'var(--text-muted)' }}>INTEGRITY</span>
          <span className="font-mono" style={{ color: 'var(--accent-cyan)' }}>SHA-256</span>
        </div>
      </div>
    </aside>
  );
}
