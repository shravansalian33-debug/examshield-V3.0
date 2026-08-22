import React, { useState } from 'react';
import { Shield, User, LogOut, ChevronDown, Activity, Sparkles } from 'lucide-react';
import { useAuth, DEMO_USERS } from '../../context/AuthContext';
import { RoleBadge } from '../common/Badge';

export function Header({ currentView, setCurrentView }) {
  const { user, logout, switchRole } = useAuth();
  const [showRoleMenu, setShowRoleMenu] = useState(false);

  return (
    <header
      style={{
        height: '60px',
        background: 'var(--bg-secondary)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 1.5rem',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      {/* Brand & Security Ticker */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
        <div
          onClick={() => setCurrentView('dashboard')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', cursor: 'pointer' }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 15px rgba(56, 189, 248, 0.4)'
            }}
          >
            <Shield size={18} style={{ color: '#ffffff' }} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
              EXAM<span style={{ color: 'var(--accent-cyan)' }}>SHIELD</span>
            </div>
            <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em' }}>
              SECURITY CONTROL CENTER
            </div>
          </div>
        </div>

        {/* Live Status indicator */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
            borderRadius: '20px',
            padding: '0.2rem 0.65rem',
            fontSize: '0.7rem',
            fontWeight: 700,
            color: 'var(--status-success)'
          }}
        >
          <span className="pulse-dot pulse-green" />
          <span>VAULT ACTIVE • SHA-256 INTEGRITY SEALED</span>
        </div>
      </div>

      {/* Right controls: Role switcher & User status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        {/* Quick Role Switcher Dropdown */}
        <div style={{ position: 'relative' }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setShowRoleMenu(!showRoleMenu)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', borderColor: 'rgba(56, 189, 248, 0.3)' }}
          >
            <Sparkles size={14} style={{ color: 'var(--accent-cyan)' }} />
            <span>Switch Demo Role</span>
            <ChevronDown size={14} />
          </button>

          {showRoleMenu && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: '100%',
                marginTop: '6px',
                width: '280px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '0.5rem',
                boxShadow: 'var(--shadow-lg)',
                zIndex: 200,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem'
              }}
            >
              <div style={{ padding: '0.35rem 0.5rem', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                1-CLICK DEMO PERSONAS
              </div>
              {DEMO_USERS.map((demo) => (
                <div
                  key={demo.username}
                  onClick={() => {
                    switchRole(demo);
                    setShowRoleMenu(false);
                  }}
                  style={{
                    padding: '0.5rem 0.65rem',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    background: user?.username === demo.username ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                    border: user?.username === demo.username ? '1px solid var(--accent-cyan)' : '1px solid transparent',
                    transition: 'background var(--transition-fast)'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-card-hover)')}
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background =
                      user?.username === demo.username ? 'rgba(56, 189, 248, 0.15)' : 'transparent')
                  }
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)' }}>{demo.label}</span>
                    <RoleBadge role={demo.role} />
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>{demo.description}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Current User Pill */}
        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', borderLeft: '1px solid var(--border-subtle)', paddingLeft: '1rem' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {user.full_name || user.username}
              </div>
              <div style={{ fontSize: '0.65rem' }}>
                <RoleBadge role={user.role} />
              </div>
            </div>

            <button
              onClick={logout}
              className="btn btn-secondary btn-icon"
              title="Sign Out"
              style={{ color: 'var(--text-muted)' }}
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
