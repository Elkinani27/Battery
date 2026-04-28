import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Briefcase, Settings, Loader, Wallet, Package, Wrench, Banknote } from 'lucide-react';

// ── Sub-page components ───
import { OwnersTab } from './OwnersTab';
import { CapitalSettings } from './CapitalSettings';

// ── Shared data & components ───
import { DEFAULT_ROLES } from './shared';

import { settingsApi, financeApi, dashboardApi } from '../../api';

/* ============================================================
   صفحة الشركاء — إدارة حقوق الملكية وتوزيع الأرباح
   ============================================================ */

export const Partners = () => {
  const [activeTab, setActiveTab] = useState('partners');
  const [loading, setLoading] = useState(true);

  // ── Shared State ───
  const [availableRoles, setAvailableRoles] = useState(DEFAULT_ROLES);
  const [employees, setEmployees] = useState([]);
  const [partners, setPartners] = useState([]);
  const [config, setConfig] = useState({ company_retain_pct: 60, partner_pool_pct: 40 });
  const [balanceSheet, setBalanceSheet] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [workersData, partnersData, distConfig, appSettingsData, bsData] = await Promise.all([
        settingsApi.getWorkers().catch(() => []),
        financeApi.getPartners().catch(() => []),
        financeApi.getDistributionConfig().catch(() => null),
        settingsApi.getAppSettings().catch(() => []),
        dashboardApi.getSummary().catch(() => null),
      ]);
      // Map workers to employees format
      setEmployees((workersData || []).map(w => ({
        id: w.id,
        name: w.name,
        role: w.role || 'فني',
        base_salary: Number(w.base_salary) || 0,
        withdrawn: 0,
      })));
      setPartners(partnersData || []);
      if (distConfig) {
        setConfig(distConfig);
      }
      if (bsData) setBalanceSheet(bsData);
      // Load Roles
      const rolesSetting = (appSettingsData || []).find(s => s.key === 'worker_roles');
      if (rolesSetting && rolesSetting.value) {
        try { setAvailableRoles(JSON.parse(rolesSetting.value)); } catch(e) { /* ignore */ }
      }
    } catch { /* fallback */ }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  // ── Derived ───
  const totalCompanyCapital = partners.reduce((sum, p) => sum + (parseFloat(p.total_invested) || 0), 0);
  const totalAccumulated = partners.reduce((sum, p) => sum + (parseFloat(p.accumulated_profits) || 0), 0);

  // ── Tabs ───
  const tabs = [
    { id: 'partners', label: 'الملاك (الشركاء)', icon: <Briefcase size={18} /> },
    { id: 'settings', label: 'إعدادات التوزيع', icon: <Settings size={18} /> },
  ];

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* ═══════ Header ═══════ */}
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(135deg, rgba(139,92,246,0.12) 0%, var(--bg-secondary) 100%)', borderBottom: '4px solid var(--accent-purple)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(139,92,246,0.15)', padding: '0.75rem', borderRadius: '12px' }}>
            <Briefcase size={28} color="var(--accent-purple)" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>إدارة الشركاء وحقوق الملكية</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>
              إدارة رأس المال، توزيع الحصص، والعمليات المالية للشركاء
            </p>
          </div>
        </div>
      </Card>

      {/* ═══════ Capital Breakdown Dashboard ═══════ */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-purple)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي رأس المال المستثمر</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-purple)' }}>{totalCompanyCapital.toLocaleString()} ج</div>
        </Card>

        {balanceSheet && (
          <>
            <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-blue)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                <Banknote size={14} /> السيولة النقدية
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{(balanceSheet.total_cash || 0).toLocaleString()} ج</div>
            </Card>
            <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-orange)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                <Package size={14} /> المخزون (بضاعة)
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{(balanceSheet.total_inventory || 0).toLocaleString()} ج</div>
            </Card>
            <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-green)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                <Wrench size={14} /> الأصول الثابتة
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{(balanceSheet.fixed_assets || 0).toLocaleString()} ج</div>
            </Card>
          </>
        )}

        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-green)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>الأرباح المتراكمة (كل الشركاء)</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{totalAccumulated.toLocaleString()} ج</div>
        </Card>
      </div>

      {/* ═══════ Tabs ═══════ */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer',
              fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit',
              color: activeTab === tab.id ? 'var(--accent-purple)' : 'var(--text-secondary)',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent-purple)' : '2px solid transparent',
              whiteSpace: 'nowrap', transition: 'all 0.2s',
            }}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* ═══════ Tab Content ═══════ */}
      {activeTab === 'partners' && (
        <OwnersTab
          partners={partners}
          setPartners={setPartners}
          totalCompanyCapital={totalCompanyCapital}
          refreshData={loadData}
        />
      )}

      {activeTab === 'settings' && (
        <CapitalSettings
          config={config}
          setConfig={setConfig}
        />
      )}
    </div>
  );
};
