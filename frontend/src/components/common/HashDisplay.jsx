import React, { useState } from 'react';
import { Copy, Check, ShieldCheck } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';

export function HashDisplay({ hash, truncate = true, length = 8, label = '', showIcon = true }) {
  const [copied, setCopied] = useState(false);
  const { showToast } = useNotification();

  if (!hash) return <span style={{ color: 'var(--text-muted)' }}>—</span>;

  const displayHash = truncate && hash.length > length * 2
    ? `${hash.substring(0, length)}...${hash.substring(hash.length - length)}`
    : hash;

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hash);
    setCopied(true);
    showToast('info', 'Hash Copied', `${hash.substring(0, 16)}... copied to clipboard`, 2000);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <span
      className="hash-pill"
      onClick={handleCopy}
      title={`Click to copy full hash: ${hash}`}
    >
      {showIcon && <ShieldCheck size={12} style={{ color: 'var(--accent-cyan)' }} />}
      {label && <span style={{ color: 'var(--text-muted)' }}>{label}:</span>}
      <span className="font-mono">{displayHash}</span>
      {copied ? (
        <Check size={12} style={{ color: 'var(--status-success)' }} />
      ) : (
        <Copy size={11} style={{ opacity: 0.6 }} />
      )}
    </span>
  );
}
