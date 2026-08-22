import React from 'react';

export function Badge({ variant = 'muted', children, className = '' }) {
  const variantClass = `badge-${variant}`;
  return (
    <span className={`badge ${variantClass} ${className}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  switch (status) {
    case 'ACTIVE':
    case 'PUBLISHED':
    case 'ISSUED':
    case 'SCANNED':
    case 'VERIFIED':
      return <Badge variant="success">{status}</Badge>;
    case 'COMPLETED':
    case 'USED':
      return <Badge variant="blue">{status}</Badge>;
    case 'DRAFT':
    case 'GENERATED':
    case 'REGISTERED':
      return <Badge variant="muted">{status}</Badge>;
    case 'CANCELLED':
    case 'VOIDED':
    case 'EXPELLED':
      return <Badge variant="danger">{status}</Badge>;
    default:
      return <Badge variant="muted">{status || 'UNKNOWN'}</Badge>;
  }
}

export function ModeBadge({ mode }) {
  switch (mode) {
    case 'ONLINE':
      return <Badge variant="cyan">ONLINE CBT</Badge>;
    case 'OFFLINE':
      return <Badge variant="purple">OFFLINE PHYSICAL</Badge>;
    case 'HYBRID':
      return <Badge variant="blue">HYBRID COMBO</Badge>;
    default:
      return <Badge variant="muted">{mode}</Badge>;
  }
}

export function SeverityBadge({ severity }) {
  switch (severity) {
    case 'CRITICAL':
      return <Badge variant="critical">CRITICAL ALERT</Badge>;
    case 'HIGH':
      return <Badge variant="danger">HIGH RISK</Badge>;
    case 'MEDIUM':
      return <Badge variant="warning">MEDIUM RISK</Badge>;
    case 'LOW':
      return <Badge variant="cyan">LOW RISK</Badge>;
    default:
      return <Badge variant="muted">{severity}</Badge>;
  }
}

export function RoleBadge({ role }) {
  switch (role) {
    case 'admin':
      return <Badge variant="danger">SYSTEM ADMIN</Badge>;
    case 'examiner':
      return <Badge variant="purple">EXAMINER</Badge>;
    case 'center_admin':
      return <Badge variant="warning">CENTER ADMIN</Badge>;
    case 'candidate':
      return <Badge variant="cyan">CANDIDATE</Badge>;
    default:
      return <Badge variant="muted">{role}</Badge>;
  }
}
