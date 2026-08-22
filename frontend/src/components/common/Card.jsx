import React from 'react';

export function Card({ title, icon: Icon, extra, children, className = '', style = {} }) {
  return (
    <div className={`card ${className}`} style={style}>
      {(title || extra) && (
        <div className="card-header">
          <div className="card-title">
            {Icon && <Icon size={18} style={{ color: 'var(--accent-cyan)' }} />}
            <span>{title}</span>
          </div>
          {extra && <div>{extra}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
