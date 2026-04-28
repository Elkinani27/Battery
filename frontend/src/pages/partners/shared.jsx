import React from 'react';
import { Button } from '../../components/ui/Button';

/* ============================================================
   Shared Styles & Sub-components for Partners Module
   ============================================================ */

// ── Shared Styles ───────
export const STYLES = {
  statCard: { padding: '1.25rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  flowArrow: { display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '0.25rem 0', color: 'var(--text-secondary)' },
  sectionLabel: { color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: '600', marginBottom: '0.25rem' },
  bigNumber: { width: '100%', fontSize: '1.35rem', fontWeight: '700', textAlign: 'center', backgroundColor: 'var(--bg-primary)', paddingLeft: '2.5rem' },
  unitBadge: { position: 'absolute', left: '1rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '1.1rem' },
};

export const flowNodeStyle = (color) => ({
  padding: '1rem 1.25rem', backgroundColor: `${color}15`, border: `1px solid ${color}40`, borderRadius: 'var(--radius-lg)', textAlign: 'center', position: 'relative',
});

// Employee Roles (Dynamic)
export const DEFAULT_ROLES = ['مدير فني', 'إدارة وتخطيط', 'مشتريات وتوريد', 'تجميع ولحام', 'فني صيانة'];


// ── Sub-components ───────────────────────────────────────────

export const IconBtn = ({ icon, onClick, title, hoverBg, hoverColor }) => (
  <button onClick={onClick} title={title} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '0.4rem', borderRadius: 'var(--radius-md)', transition: 'all 0.2s' }} onMouseEnter={e => { e.currentTarget.style.backgroundColor = hoverBg; e.currentTarget.style.color = hoverColor; }} onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}>
    {icon}
  </button>
);

export const UnitInput = ({ value, onChange, unit = 'ج', min, max, disabled }) => (
  <div style={{ position: 'relative', display: 'flex', alignItems: 'center', opacity: disabled ? 0.6 : 1 }}>
    <input type="number" className="input-field" value={value} onChange={e => onChange(e.target.value)} min={min} max={max} disabled={disabled} style={STYLES.bigNumber} />
    <span style={STYLES.unitBadge}>{unit}</span>
  </div>
);

export const InfoRow = ({ label, value, color, border, subText }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...(border ? { borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' } : {}) }}>
    <span style={{ color: 'var(--text-secondary)' }}>{label} {subText && <span style={{fontSize: '0.75rem', opacity: 0.7}}>({subText})</span>}</span>
    <strong style={{ color: color || 'var(--text-primary)' }}>{value}</strong>
  </div>
);

export const FlowNode = ({ color, label, amount, large, icon }) => (
  <div style={{ ...flowNodeStyle(color), ...(large ? { border: `2px solid ${color}50`, background: `${color}18` } : {}) }}>
    {icon && <div style={{ margin: '0 auto 0.25rem' }}>{icon}</div>}
    <div style={{ fontSize: large ? '0.85rem' : '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', fontWeight: large ? '600' : '400' }}>{label}</div>
    <div style={{ fontSize: large ? '1.75rem' : '1.25rem', fontWeight: large ? '800' : '700', color }}>{amount}</div>
  </div>
);
