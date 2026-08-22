import React from 'react';

export function MetricStat({ label, value, subtext, icon: Icon, color = 'cyan', badge = null }) {
  const colorMap = {
    cyan: { text: 'var(--accent-cyan)', bg: 'var(--accent-cyan-bg)', border: 'rgba(56, 189, 248, 0.2)' },
    green: { text: 'var(--status-success)', bg: 'var(--status-success-bg)', border: 'rgba(16, 185, 129, 0.2)' },
    yellow: { text: 'var(--status-warning)', bg: 'var(--status-warning-bg)', border: 'rgba(245, 158, 11, 0.2)' },
    red: { text: 'var(--status-danger)', bg: 'var(--status-danger-bg)', border: 'rgba(239, 68, 68, 0.2)' },
    purple: { text: 'var(--status-purple)', bg: 'var(--status-purple-bg)', border: 'rgba(168, 85, 247, 0.2)' },
  };

  const scheme = colorMap[color] || colorMap.cyan;

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: `1px solid ${scheme.border}`,
        borderRadius: '10px',
        padding: '1.15rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        boxShadow: 'var(--shadow-md)',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
          {label}
        </span>
        {Icon && (
          <div
            style={{
              padding: '0.4rem',
              borderRadius: '6px',
              background: scheme.bg,
              color: scheme.text,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Icon size={18} />
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
        <span style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
          {value}
        </span>
        {badge}
      </div>

      {subtext && (
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {subtext}
        </span>
      )}
    </div>
  );
}
