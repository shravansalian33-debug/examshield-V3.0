import React from 'react';
import { ShieldCheck, FileText, QrCode, Lock, CheckCircle2 } from 'lucide-react';
import { HashDisplay } from '../common/HashDisplay';
import { StatusBadge } from '../common/Badge';

export function FingerprintCard({ paper, onTrace, onIssue }) {
  if (!paper) return null;

  const metadata = paper.metadata || {};

  return (
    <div
      style={{
        background: 'linear-gradient(135deg, rgba(17, 28, 53, 0.95) 0%, rgba(13, 21, 39, 0.95) 100%)',
        border: '1px solid rgba(56, 189, 248, 0.3)',
        borderRadius: '10px',
        padding: '1.25rem',
        boxShadow: 'var(--shadow-md), 0 0 15px rgba(56, 189, 248, 0.1)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
        position: 'relative'
      }}
    >
      {/* Top row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div
            style={{
              padding: '0.4rem',
              borderRadius: '6px',
              background: 'var(--accent-cyan-bg)',
              color: 'var(--accent-cyan)'
            }}
          >
            <ShieldCheck size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>PAPER INSTANCE ID</div>
            <div className="font-mono" style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
              {paper.id}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <StatusBadge status={paper.status} />
          {metadata.set_code && (
            <span className="badge badge-purple">SET {metadata.set_code}</span>
          )}
        </div>
      </div>

      {/* SHA-256 Fingerprint Block */}
      <div
        style={{
          background: 'rgba(0, 0, 0, 0.4)',
          border: '1px dashed rgba(56, 189, 248, 0.35)',
          borderRadius: '8px',
          padding: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--accent-cyan)', fontWeight: 700, letterSpacing: '0.05em' }}>
            <Lock size={12} style={{ display: 'inline', marginRight: '4px' }} />
            CRYPTOGRAPHIC SHA-256 FINGERPRINT
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--status-success)', display: 'flex', alignItems: 'center', gap: '3px' }}>
            <CheckCircle2 size={12} /> TAMPER-SEALED
          </span>
        </div>

        <HashDisplay hash={paper.fingerprint} truncate={false} />
      </div>

      {/* Metadata Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '0.75rem',
          fontSize: '0.8rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.06)',
          paddingTop: '0.75rem'
        }}
      >
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>TARGET CENTER</span>
          <span style={{ fontWeight: 600 }}>{metadata.center_id || 'Global / Unassigned'}</span>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>QUESTIONS INCLUDED</span>
          <span style={{ fontWeight: 600 }}>{paper.question_order ? paper.question_order.length : '—'} Questions</span>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.7rem' }}>GENERATED AT</span>
          <span className="font-mono" style={{ fontSize: '0.75rem' }}>
            {new Date(paper.generated_at).toLocaleTimeString()}
          </span>
        </div>
      </div>

      {/* Action triggers */}
      {(onTrace || onIssue) && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.25rem' }}>
          {onIssue && paper.status === 'GENERATED' && (
            <button className="btn btn-primary btn-sm" onClick={() => onIssue(paper)}>
              Issue Paper to Center
            </button>
          )}
          {onTrace && (
            <button className="btn btn-secondary btn-sm" onClick={() => onTrace(paper.id)}>
              Trace Custody Timeline
            </button>
          )}
        </div>
      )}
    </div>
  );
}
