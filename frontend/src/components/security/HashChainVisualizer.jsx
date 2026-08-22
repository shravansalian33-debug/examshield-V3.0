import React from 'react';
import { Link2, ShieldCheck, AlertOctagon, CheckCircle2, User, Clock, FileCode } from 'lucide-react';
import { HashDisplay } from '../common/HashDisplay';
import { Badge } from '../common/Badge';

export function HashChainVisualizer({ events = [], chainIntegrity = { valid: true } }) {
  const isChainValid = chainIntegrity?.valid;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Chain Status Banner */}
      <div
        style={{
          background: isChainValid
            ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.08) 100%)'
            : 'linear-gradient(135deg, rgba(239, 68, 68, 0.2) 0%, rgba(185, 28, 28, 0.1) 100%)',
          border: `1px solid ${isChainValid ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.5)'}`,
          borderRadius: '8px',
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {isChainValid ? (
            <ShieldCheck size={26} style={{ color: 'var(--status-success)' }} />
          ) : (
            <AlertOctagon size={26} style={{ color: 'var(--status-danger)' }} />
          )}
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: isChainValid ? 'var(--status-success)' : 'var(--status-danger)' }}>
              {isChainValid ? 'CRYPTOGRAPHIC AUDIT CHAIN VERIFIED' : 'AUDIT CHAIN COMPROMISED / HASH MISMATCH'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {isChainValid
                ? `All ${events.length} chronological audit events form an unbroken SHA-256 hash sequence.`
                : `Chain integrity check failed at index #${chainIntegrity.brokenAt}. Reason: ${chainIntegrity.reason}`}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className="badge badge-cyan font-mono">
            {events.length} TOTAL BLOCKS
          </span>
          <span className={`badge ${isChainValid ? 'badge-success' : 'badge-danger'}`}>
            {isChainValid ? 'STATUS: VALID' : 'STATUS: TAMPER DETECTED'}
          </span>
        </div>
      </div>

      {/* Hash-Chain Sequence Timeline */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {events.map((event, idx) => {
          const isFirst = idx === 0;
          const metadata = event.metadata || {};
          const timestamp = new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

          return (
            <div
              key={event.id || idx}
              style={{
                position: 'relative',
                display: 'flex',
                gap: '1rem',
                alignItems: 'stretch'
              }}
            >
              {/* Left Line & Block Number */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '40px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: 'var(--bg-secondary)',
                    border: '2px solid var(--accent-cyan)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    color: 'var(--accent-cyan)',
                    fontFamily: 'var(--font-mono)',
                    zIndex: 2
                  }}
                >
                  #{idx + 1}
                </div>
                {idx < events.length - 1 && (
                  <div
                    style={{
                      width: '2px',
                      flex: 1,
                      background: 'linear-gradient(to bottom, var(--accent-cyan), rgba(56, 189, 248, 0.2))',
                      margin: '4px 0'
                    }}
                  />
                )}
              </div>

              {/* Event Content Card */}
              <div
                style={{
                  flex: 1,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '0.9rem 1.1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                {/* Header Row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="badge badge-purple">{event.event_type}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <Clock size={12} /> {timestamp}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {event.actor_id && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <User size={12} /> {event.actor_id.substring(0, 8)}...
                      </span>
                    )}
                    {event.paper_id && (
                      <span className="badge badge-cyan font-mono" style={{ fontSize: '0.65rem' }}>
                        PAPER: {event.paper_id.substring(0, 12)}...
                      </span>
                    )}
                  </div>
                </div>

                {/* Metadata details snippet */}
                {Object.keys(metadata).length > 0 && (
                  <div
                    style={{
                      background: 'rgba(0, 0, 0, 0.3)',
                      borderRadius: '4px',
                      padding: '0.4rem 0.65rem',
                      fontSize: '0.75rem',
                      color: 'var(--text-secondary)',
                      fontFamily: 'var(--font-mono)'
                    }}
                  >
                    {JSON.stringify(metadata)}
                  </div>
                )}

                {/* Hash Linkage Pair */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                    paddingTop: '0.5rem',
                    fontSize: '0.75rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>PREV HASH:</span>
                    <HashDisplay hash={event.previous_event_hash} length={6} />
                  </div>

                  <Link2 size={14} style={{ color: 'var(--accent-cyan)', opacity: 0.6 }} />

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>BLOCK HASH:</span>
                    <HashDisplay hash={event.event_hash} length={6} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
