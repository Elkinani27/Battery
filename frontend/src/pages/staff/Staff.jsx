import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Loader, Users, Briefcase, Wallet, Banknote, Package, Wrench } from 'lucide-react';
import { settingsApi, financeApi, dashboardApi } from '../../api';

import { EmployeesTab } from './EmployeesTab';
import { OwnersTab } from '../partners/OwnersTab';
import { CapitalSettings } from '../partners/CapitalSettings';
import { SalariesTab } from './SalariesTab';

const DEFAULT_ROLES = ['مدير فني', 'إدارة وتخطيط', 'مشتريات وتوريد', 'تجميع ولحام', 'فني صيانة'];

export const Staff = () => {
  const [activeTab, setActiveTab] = useState('employees');
  const [loading, setLoading] = useState(true);

  // Shared state
  const [employees, setEmployees] = useState([]);
  const [partners, setPartners] = useState([]);
  const [availableRoles, setAvailableRoles] = useState(DEFAULT_ROLES);
  const [config, setConfig] = useState({});
  const [salariesList, setSalariesList] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState(['كاش', 'فودافون كاش', 'إنستاباي']);
  const [balanceSheet, setBalanceSheet] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [workersData, partnersData, distConfig, appSettingsData, salariesData, bsData] = await Promise.all([
        settingsApi.getWorkers().catch(() => []),
        financeApi.getPartners().catch(() => []),
        financeApi.getDistributionConfig().catch(() => null),
        settingsApi.getAppSettings().catch(() => []),
        financeApi.listSalaries().catch(() => []),
        dashboardApi.getSummary().catch(() => null),
      ]);

      setEmployees((workersData || []).map(w => ({
        id: w.id, name: w.name, username: w.username, role: w.role || 'technician',
        base_salary: Number(w.base_salary) || 0, is_active: w.is_active, partner_id: w.partner_id,
      })));
      setPartners(partnersData || []);
      if (distConfig) setConfig(distConfig);
      setSalariesList(salariesData || []);
      if (bsData) setBalanceSheet(bsData);

      const rolesSetting = (appSettingsData || []).find(s => s.key === 'worker_roles');
      if (rolesSetting?.value) { try { setAvailableRoles(JSON.parse(rolesSetting.value)); } catch(e) {} }

      const methodsSetting = (appSettingsData || []).find(s => s.key === 'payment_methods');
      if (methodsSetting?.value) { try { setPaymentMethods(JSON.parse(methodsSetting.value)); } catch(e) {} }
    } catch { }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const activeEmployees = employees.filter(e => e.is_active !== false);
  const totalCompanyCapital = partners.reduce((s, p) => s + (parseFloat(p.total_invested) || 0), 0);
  const totalSalaries = activeEmployees.reduce((s, e) => s + (e.base_salary || 0), 0);

  const tabs = [
    { id: 'employees', label: 'الموظفين', icon: <Users size={18} /> },
    { id: 'partners', label: 'الشركاء / الملاك', icon: <Briefcase size={18} /> },
    { id: 'salaries', label: 'الرواتب والسلف', icon: <Wallet size={18} /> },
  ];

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(135deg, rgba(59,130,246,0.12) 0%, var(--bg-secondary) 100%)', borderBottom: '4px solid var(--accent-blue)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(59,130,246,0.15)', padding: '0.75rem', borderRadius: '12px' }}>
            <Users size={28} color="var(--accent-blue)" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>طاقم العمل والشركاء</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>إدارة الموظفين والشركاء والرواتب من مكان واحد</p>
          </div>
        </div>
      </Card>

      {/* Summary Dashboard */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-blue)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>الموظفين النشطين</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{activeEmployees.length}</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-green)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>إجمالي الرواتب</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{totalSalaries.toLocaleString()} ج</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-purple)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>رأس المال المستثمر</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-purple)' }}>{totalCompanyCapital.toLocaleString()} ج</div>
        </Card>
        {balanceSheet && (<>
          <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-blue)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}><Banknote size={13} /> السيولة النقدية</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{(balanceSheet.total_cash || 0).toLocaleString()} ج</div>
          </Card>
          <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-orange)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}><Package size={13} /> المخزون</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{(balanceSheet.total_inventory || 0).toLocaleString()} ج</div>
          </Card>
          <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-green)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}><Wrench size={13} /> الأصول الثابتة</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{(balanceSheet.fixed_assets || 0).toLocaleString()} ج</div>
          </Card>
        </>)}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer', fontWeight: '600',
            display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit', whiteSpace: 'nowrap',
            color: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--text-secondary)',
            borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent',
          }}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'employees' && (
        <EmployeesTab employees={employees} availableRoles={availableRoles} setAvailableRoles={setAvailableRoles} refreshData={loadData} />
      )}

      {activeTab === 'partners' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
          <OwnersTab partners={partners} totalCompanyCapital={totalCompanyCapital} refreshData={loadData} />
          <CapitalSettings config={config} setConfig={setConfig} />
        </div>
      )}

      {activeTab === 'salaries' && (
        <SalariesTab workers={employees} salariesList={salariesList} paymentMethods={paymentMethods} refreshData={loadData} />
      )}
    </div>
  );
};
