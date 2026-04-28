import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Percent, Settings, CheckCircle } from 'lucide-react';
import { STYLES, UnitInput } from './shared';
import { financeApi } from '../../api';

/* ============================================================
   تبويب إعدادات توزيع الأرباح
   ============================================================ */

export const CapitalSettings = ({ config, setConfig }) => {
  const [submitting, setSubmitting] = useState(false);
  const [localConfig, setLocalConfig] = useState({
     tax_pct: config?.tax_pct || 0,
     reserve_pct: config?.reserve_pct || 5,
     partner_pool_pct: config?.partner_pool_pct || 70,
     employee_distribution_method: config?.employee_distribution_method || 'points',
     notes: 'تحديث من لوحة التحكم'
  });

  // Employee pool is always 100 - partner_pool_pct (auto-calculated)
  const employeePoolPct = 100 - (parseFloat(localConfig.partner_pool_pct) || 0);

  const saveConfig = async () => {
    const partnerPct = parseFloat(localConfig.partner_pool_pct) || 0;
    if (partnerPct < 0 || partnerPct > 100) return customAlert('نسبة حصة الملاك يجب أن تكون بين 0 و 100');
    setSubmitting(true);
    try {
      const dataToSave = {
        tax_pct: parseFloat(localConfig.tax_pct) || 0,
        reserve_pct: parseFloat(localConfig.reserve_pct) || 0,
        partner_pool_pct: partnerPct,
        employee_pool_pct: employeePoolPct,
        employee_distribution_method: localConfig.employee_distribution_method,
        notes: localConfig.notes,
        effective_from: new Date().toISOString().split('T')[0]
      };
      const saved = await financeApi.createDistributionConfig(dataToSave);
      setConfig(saved);
      customAlert('تم تحديث وحفظ الإعدادات بنجاح! ✅');
    } catch (err) {
      customAlert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
             <Settings size={20} color="var(--accent-purple)" />
             إعدادات توزيع الأرباح الشهرية
          </h2>
        </div>
        
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.95rem' }}>
           يتم تقسيم الربح الصافي (بعد خصم المصروفات) على: ضرائب → احتياطي → <strong>حصة الملاك</strong> + <strong>حصة طاقم العمل والشركة</strong>.
        </p>

        {/* Section 1: Pre-distribution deductions */}
        <h3 style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>الخصومات قبل التوزيع</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
          
          <div style={STYLES.statCard}>
            <label style={STYLES.sectionLabel}>ضريبة مستقطعة (٪)</label>
            <UnitInput value={String(localConfig.tax_pct)} onChange={val => setLocalConfig(p => ({...p, tax_pct: val}))} unit="%" min={0} max={100} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>تُخصم من صافي الربح أولاً</span>
          </div>

          <div style={STYLES.statCard}>
            <label style={STYLES.sectionLabel}>احتياطي الطوارئ والتوسع (٪)</label>
            <UnitInput value={String(localConfig.reserve_pct)} onChange={val => setLocalConfig(p => ({...p, reserve_pct: val}))} unit="%" min={0} max={100} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>تُخصم بعد الضرائب وتبقى كرصيد للورشة</span>
          </div>
        </div>

        {/* Section 2: Distribution Split */}
        <h3 style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>تقسيم الأرباح القابلة للتوزيع</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem' }}>
          أدخل نسبة حصة الملاك فقط — حصة طاقم العمل (الشركة) ستكون المتبقي تلقائياً.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          <div style={{ ...STYLES.statCard, border: '1px solid var(--accent-purple)', background: 'rgba(139,92,246,0.05)' }}>
            <label style={{ ...STYLES.sectionLabel, color: 'var(--accent-purple)' }}>حصة الملاك / الشركاء (٪)</label>
            <UnitInput value={String(localConfig.partner_pool_pct)} onChange={val => setLocalConfig(p => ({...p, partner_pool_pct: val}))} unit="%" min={0} max={100} />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>تُوزع بين الشركاء حسب نسبة رأس مالهم</span>
          </div>

          <div style={{ ...STYLES.statCard, border: '1px solid var(--accent-green)', background: 'rgba(34,197,94,0.05)' }}>
            <label style={{ ...STYLES.sectionLabel, color: 'var(--accent-green)' }}>حصة طاقم العمل / الشركة (٪)</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <div style={{ ...STYLES.bigNumber, backgroundColor: 'var(--bg-primary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', textAlign: 'center', color: employeePoolPct >= 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                {employeePoolPct} %
              </div>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>= 100% − حصة الملاك (تُحسب تلقائياً)</span>
          </div>
        </div>

        {/* Visual Summary Bar */}
        <div style={{ marginTop: '1.5rem', padding: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>ملخص بصري:</span>
          </div>
          <div style={{ display: 'flex', height: '32px', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--border)' }}>
            {Number(localConfig.partner_pool_pct) > 0 && (
              <div style={{ width: `${localConfig.partner_pool_pct}%`, backgroundColor: 'var(--accent-purple)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '0.75rem', fontWeight: 'bold', minWidth: '40px' }}>
                الملاك {localConfig.partner_pool_pct}%
              </div>
            )}
            {employeePoolPct > 0 && (
              <div style={{ width: `${employeePoolPct}%`, backgroundColor: 'var(--accent-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '0.75rem', fontWeight: 'bold', minWidth: '40px' }}>
                طاقم العمل {employeePoolPct}%
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
           <Button variant="primary" onClick={saveConfig} disabled={employeePoolPct < 0 || submitting}>
             {submitting ? 'جاري الحفظ...' : 'اعتماد وحفظ الإعدادات'}
           </Button>
        </div>

      </Card>

    </div>
  );
};
