import React from 'react';
import { QrCode, FileCheck, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '../common/Badge';

export function BarcodePreview({ sheet, onScan }) {
  if (!sheet) return null;

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '8px',
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileCheck size={18} style={{ color: 'var(--status-purple)' }} />
          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>PHYSICAL ANSWER SHEET</span>
        </div>
        <StatusBadge status={sheet.status} />
      </div>

      {/* Simulated High-Tech Barcode Graphic */}
      <div
        style={{
          background: '#ffffff',
          color: '#000000',
          borderRadius: '6px',
          padding: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.5rem',
          fontFamily: 'monospace'
        }}
      >
        <div style={{ display: 'flex', gap: '2px', height: '42px', alignItems: 'stretch' }}>
          {Array.from({ length: 48 }).map((_, i) => {
            const width = (i % 3 === 0 ? 3 : i % 2 === 0 ? 2 : 1);
            return (
              <div
                key={i}
                style={{
                  width: `${width}px`,
                  background: '#000000',
                  marginRight: '1px'
                }}
              />
            );
          })}
        </div>
        <div style={{ fontSize: '0.85rem', fontWeight: 800, letterSpacing: '0.15em' }}>
          {sheet.barcode || 'AS-UNASSIGNED'}
        </div>
      </div>

      {/* Sheet Metadata */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.75rem' }}>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>CANDIDATE / SEAT:</span>
          <div style={{ fontWeight: 600 }}>{sheet.candidate_id || 'Unassigned / Ingested at Center'}</div>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>REGISTERED TIME:</span>
          <div className="font-mono">{sheet.registered_at ? new Date(sheet.registered_at).toLocaleTimeString() : '—'}</div>
        </div>
      </div>

      {sheet.scan_url && (
        <div
          style={{
            background: 'var(--accent-cyan-bg)',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            borderRadius: '4px',
            padding: '0.5rem',
            fontSize: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <CheckCircle2 size={14} style={{ color: 'var(--accent-cyan)' }} />
          <span style={{ color: 'var(--text-primary)', wordBreak: 'break-all' }}>
            Scan Upload: {sheet.scan_url}
          </span>
        </div>
      )}

      {onScan && sheet.status !== 'SCANNED' && sheet.status !== 'VERIFIED' && (
        <button
          className="btn btn-primary btn-sm"
          onClick={() => onScan(sheet.id)}
          style={{ marginTop: '0.25rem' }}
        >
          Record Optical Scan & Ingestion
        </button>
      )}
    </div>
  );
}
