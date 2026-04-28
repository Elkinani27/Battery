import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Lock, AlertTriangle, RefreshCw, Calculator, Loader, BookOpen, History, Shield, Settings } from 'lucide-react';
import { financeApi } from '../../api';
import { CapitalSettings } from '../partners/CapitalSettings';
import { DistributionHistory } from './DistributionHistory';
import { ReserveFund } from './ReserveFund';

/* ============================================================
   صفحة الحسابات الشهرية — 4 تبويبات
   ============================================================ */

export const Accounting = () => {
  const [activeTab, setActiveTab] = useState('settlement');
  const [calc, setCalc] = useState(null);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [calcData, configData] = await Promise.all([
        financeApi.calculateDistribution(),
        financeApi.getDistributionConfig().catch(() => null)
      ]);
      setCalc(calcData);
      if (configData) setConfig(configData);
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء جلب حسابات التصفية.');
    } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const approveDistribution = async () => {
    customConfirm('هل أنت متأكد من اعتماد تصفية الشهر؟ سيتم توليد قيود نقدية وتحديث الأرصدة تلقائياً — لا رجوع فيه.', async () => {
      setSubmitting(true);
      try {
        await financeApi.approveDistribution({ notes: "اعتماد التصفية الشهرية" });
        customAlert('تم إغلاق الشهر وتوزيع الأرباح بنجاح! ✅');
        loadData();
      } catch (err) { customAlert(err.message || 'فشل الاعتماد'); }
      finally { setSubmitting(false); }
    });
  };

  const tabs = [
    { id: 'settlement', label: 'التصفية الحالية', icon: <Calculator size={18} /> },
    { id: 'settings', label: 'إعدادات التوزيع', icon: <Settings size={18} /> },
    { id: 'history', label: 'سجل التصفيات', icon: <History size={18} /> },
    { id: 'reserve', label: 'صندوق الاحتياطي', icon: <Shield size={18} /> },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(to left, var(--bg-secondary), var(--bg-tertiary))', borderBottom: '4px solid var(--accent-red)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', padding: '0.75rem', borderRadius: '12px' }}>
            <BookOpen size={28} color="var(--accent-red)" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>الحسابات والتصفية الشهرية</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>إغلاق الشهر وتوزيع الأرباح على الملاك وطاقم العمل</p>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer', fontWeight: '600',
            display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit', whiteSpace: 'nowrap',
            color: activeTab === tab.id ? 'var(--accent-red)' : 'var(--text-secondary)',
            borderBottom: activeTab === tab.id ? '2px solid var(--accent-red)' : '2px solid transparent',
          }}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Current Settlement */}
      {activeTab === 'settlement' && (
        <SettlementTab calc={calc} config={config} loading={loading} error={error} submitting={submitting} loadData={loadData} approveDistribution={approveDistribution} />
      )}

      {/* Tab 2: Distribution Settings */}
      {activeTab === 'settings' && config && (
        <CapitalSettings config={config} setConfig={setConfig} />
      )}

      {/* Tab 3: History */}
      {activeTab === 'history' && <DistributionHistory />}

      {/* Tab 4: Reserve Fund */}
      {activeTab === 'reserve' && <ReserveFund />}
    </div>
  );
};

/* ── Settlement Tab (extracted from old Accounting) ── */
const SettlementTab = ({ calc, config, loading, error, submitting, loadData, approveDistribution }) => {
  if (loading && !calc) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Loader size={28} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }
  if (error) {
    return (
      <Card style={{ padding: '2rem', textAlign: 'center' }}>
        <AlertTriangle size={48} color="var(--accent-red)" style={{ marginBottom: '1rem' }} />
        <h3 style={{ color: 'var(--accent-red)' }}>{error}</h3>
        <Button variant="outline" onClick={loadData} icon={<RefreshCw size={16} />}>إعادة المحاولة</Button>
      </Card>
    );
  }
  if (!calc || !config) return null;

  const employeePoolPct = 100 - Number(config.partner_pool_pct);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="outline" onClick={loadData} icon={<RefreshCw size={16} />}>تحديث الحسبة</Button>
      </div>

      {/* Step 1 */}
      <h2 style={{ margin: 0, fontSize: '1.1rem' }}>1. ملخص الفترة</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي الإيرادات</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 'bold' }}>{calc.total_revenue.toLocaleString()} ج</div>
        </Card>
        <Card style={{ textAlign: 'center', borderTop: '2px solid var(--accent-red)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>تكلفة الخامات (COGS)</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>- {calc.total_cogs.toLocaleString()} ج</div>
        </Card>
        <Card style={{ textAlign: 'center', borderTop: '2px solid var(--accent-green)', backgroundColor: 'rgba(34,197,94,0.06)' }}>
          <div style={{ color: 'var(--accent-green)', fontSize: '0.85rem', fontWeight: '600' }}>مجمل الربح</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{calc.gross_profit.toLocaleString()} ج</div>
        </Card>
      </div>

      {/* Step 2 */}
      <h2 style={{ margin: 0, fontSize: '1.1rem' }}>2. خصم المصروفات والرواتب</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center', borderLeft: '2px solid var(--accent-orange)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>رواتب الفريق</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>- {calc.total_salaries.toLocaleString()} ج</div>
        </Card>
        <Card style={{ textAlign: 'center', borderLeft: '2px solid var(--accent-orange)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>مصروفات تشغيلية</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>- {(calc.total_expenses + calc.total_overhead).toLocaleString()} ج</div>
        </Card>
        <Card style={{ textAlign: 'center', borderLeft: '2px solid var(--accent-orange)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إهلاك الأصول</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>- {calc.total_depreciation.toLocaleString()} ج</div>
        </Card>
        <Card style={{ textAlign: 'center', backgroundColor: 'var(--accent-red)', color: 'white' }}>
          <div style={{ opacity: 0.8, fontSize: '0.85rem' }}>صافي الربح قبل التوزيع</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{calc.net_profit.toLocaleString()} ج</div>
        </Card>
      </div>

      {/* Step 3 */}
      <h2 style={{ margin: 0, fontSize: '1.1rem' }}>3. تفصيل التوزيع المقترح</h2>
      <Card style={{ padding: '1.5rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 1fr) 1fr', gap: '1rem' }}>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <li style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>الضرائب المقتطعة:</span>
              <strong>{calc.tax_amount.toLocaleString()} ج</strong>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>احتياطي الطوارئ ({config.reserve_pct}%):</span>
              <strong>{calc.reserve_amount.toLocaleString()} ج</strong>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
              <span style={{ color: 'var(--accent-purple)' }}>حصة الملاك ({config.partner_pool_pct}%):</span>
              <strong>{calc.partner_pool_amount.toLocaleString()} ج</strong>
            </li>
            <li style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
              <span style={{ color: 'var(--accent-green)' }}>حصة طاقم العمل / الشركة ({employeePoolPct}%):</span>
              <strong>{calc.employee_pool_amount.toLocaleString()} ج</strong>
            </li>
          </ul>

          <div style={{ padding: '1rem', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
            <h4 style={{ margin: '0 0 1rem 0' }}>تفصيل حصص الشركاء</h4>
            {calc.partner_splits.map(ps => (
              <div key={ps.partner_id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
                <span>{ps.name} <span style={{color: 'var(--text-secondary)'}}>({ps.share_pct}%)</span></span>
                <strong style={{ color: 'var(--accent-purple)' }}>{ps.net_amount.toLocaleString()} ج</strong>
              </div>
            ))}
            
            <h4 style={{ margin: '1rem 0 1rem 0' }}>حوافز طاقم العمل</h4>
            {calc.employee_splits.length > 0 ? calc.employee_splits.map(es => (
              <div key={es.worker_id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
                <span>{es.name} <span style={{color: 'var(--text-secondary)'}}>({es.points} نقطة)</span></span>
                <strong style={{ color: 'var(--accent-green)' }}>{es.net_amount.toLocaleString()} ج</strong>
              </div>
            )) : (
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>لم يتم اعتماد نقاط خلال هذه الفترة.</div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '2rem', borderTop: '1px solid var(--border)', paddingTop: '1.5rem', gap: '1rem' }}>
          <Button variant="primary" onClick={approveDistribution} disabled={submitting} style={{ background: 'linear-gradient(135deg, #e11d48, #be123c)' }}>
            <Lock size={16} /> {submitting ? 'جاري الاعتماد...' : 'اعتماد التصفية وإغلاق الفترة'}
          </Button>
        </div>
      </Card>
    </div>
  );
};
