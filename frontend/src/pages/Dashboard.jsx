import React, { useState, useEffect } from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Table } from '../components/ui/Table';
import { Activity, AlertTriangle, Wallet, PackageCheck, Loader } from 'lucide-react';
import { dashboardApi, ordersApi } from '../api';

export const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [bs, setBs] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [statsData, ordersData, bsData] = await Promise.all([
          dashboardApi.getStats().catch(() => null),
          ordersApi.list(0, 5).catch(() => []),
          dashboardApi.getSummary().catch(() => null),
        ]);
        setStats(statsData || {
          active_orders: 0, completed_this_month: 0,
          monthly_revenue: 0, low_stock_total: 0, pending_tasks: 0,
        });
        setRecentOrders(ordersData?.data || ordersData || []);
        setBs(bsData);
      } catch {
        // fallback
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const getStatusBadge = (status) => {
    switch(status) {
      case 'in_progress': return <Badge color="blue">قيد العمل</Badge>;
      case 'testing': return <Badge color="purple">قيد الفحص</Badge>;
      case 'pending_deposit': return <Badge color="amber">بانتظار العربون</Badge>;
      case 'completed': return <Badge color="green">مكتمل</Badge>;
      case 'delivered': return <Badge color="green">تم التسليم</Badge>;
      default: return <Badge color="gray">{status}</Badge>;
    }
  };

  const columns = [
    { header: 'رقم التشغيلة', accessor: 'serial_number' },
    { header: 'العميل', accessor: 'customer_name' },
    { header: 'نوع الطلب', render: (row) => {
      const map = { assembly: 'تجميع جديد', repair: 'صيانة', custom: 'مخصص' };
      return <span style={{ color: 'var(--text-secondary)' }}>{map[row.order_type] || row.order_type}</span>;
    }},
    { header: 'الحالة', render: (row) => getStatusBadge(row.status) },
    { header: 'الأولوية', render: (row) => row.priority === 'urgent' ? <Badge color="red">عاجل</Badge> : <span style={{ color: 'var(--text-secondary)' }}>عادي</span> },
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
        <Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} />
      </div>
    );
  }

  const s = stats || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>لوحة التحكم</h1>
      </div>
      
      {/* Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
        
        <Card style={{ borderBottom: '3px solid var(--accent-blue)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>طلبات نشطة</h3>
            <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{s.active_orders || 0}</div>
          </div>
          <div style={{ backgroundColor: 'rgba(59, 130, 246, 0.1)', padding: '0.75rem', borderRadius: '50%', color: 'var(--accent-blue)' }}>
            <Activity size={24} />
          </div>
        </Card>
        
        <Card style={{ borderBottom: '3px solid var(--accent-red)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>تنبيهات مخزون</h3>
            <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{s.low_stock_total || 0}</div>
          </div>
          <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: '0.75rem', borderRadius: '50%', color: 'var(--accent-red)' }}>
            <AlertTriangle size={24} />
          </div>
        </Card>
        
        <Card style={{ borderBottom: '3px solid var(--accent-green)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>إيراد الشهر</h3>
            <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{(s.monthly_revenue || 0).toLocaleString()} ج</div>
          </div>
          <div style={{ backgroundColor: 'rgba(34, 197, 94, 0.1)', padding: '0.75rem', borderRadius: '50%', color: 'var(--accent-green)' }}>
            <Wallet size={24} />
          </div>
        </Card>

        <Card style={{ borderBottom: '3px solid var(--accent-purple)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>مهام معلقة</h3>
            <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{s.pending_tasks || 0}</div>
          </div>
          <div style={{ backgroundColor: 'rgba(139, 92, 246, 0.1)', padding: '0.75rem', borderRadius: '50%', color: 'var(--accent-purple)' }}>
            <PackageCheck size={24} />
          </div>
        </Card>
        
      </div>

      {/* Notification Alerts */}
      {((s.low_stock_total || 0) > 0 || (s.pending_tasks || 0) > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {(s.low_stock_total || 0) > 0 && (
            <Card style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', backgroundColor: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)' }}>
              <AlertTriangle size={20} color="var(--accent-red)" />
              <span><strong style={{ color: 'var(--accent-red)' }}>{s.low_stock_total} صنف</strong> وصل الحد الأدنى من المخزون — <a href="/inventory" style={{ color: 'var(--accent-blue)' }}>اعرض المخزون</a></span>
            </Card>
          )}
          {(s.pending_tasks || 0) > 0 && (
            <Card style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', backgroundColor: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)' }}>
              <PackageCheck size={20} color="var(--accent-purple)" />
              <span><strong style={{ color: 'var(--accent-purple)' }}>{s.pending_tasks} مهمة</strong> بانتظار الإنجاز — <a href="/tasks" style={{ color: 'var(--accent-blue)' }}>اعرض المهام</a></span>
            </Card>
          )}
        </div>
      )}

      {/* Dashboard Summary (Balance Sheet) */}
      {bs && (
        <Card style={{ padding: '1.5rem', marginTop: '0.5rem', borderRight: '4px solid var(--accent-purple)' }}>
          <h2 style={{ fontSize: '1.25rem', margin: '0 0 1.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Wallet size={20} color="var(--accent-purple)" />
            الميزانية العمومية للورشة
          </h2>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem' }}>
             {/* الأصول Assets */}
             <div>
                <h3 style={{ borderBottom: '2px solid var(--border)', paddingBottom: '0.5rem', color: 'var(--text-secondary)' }}>الأصول (Assets)</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>نقدية في الخزائن</span><strong>{bs.total_cash.toLocaleString()} ج</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>مخزون خامات وتام وتحت العمل</span><strong>{bs.total_inventory.toLocaleString()} ج</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>أصول ثابتة (معدات) صافية</span><strong>{bs.fixed_assets.toLocaleString()} ج</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>ذمم عملاء (أرصدة مدينة)</span><strong>{bs.accounts_receivable.toLocaleString()} ج</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>صندوق احتياطي طوارئ</span><strong>{bs.reserve_balance.toLocaleString()} ج</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', marginTop: '0.5rem', background: 'var(--bg-tertiary)', fontWeight: 'bold' }}>
                   <span style={{color: 'var(--accent-blue)'}}>إجمالي الأصول</span><span style={{color: 'var(--accent-blue)', fontSize: '1.2rem'}}>{bs.total_assets.toLocaleString()} ج</span>
                </div>
             </div>

             {/* الخصوم وحقوق الملكية Liabilities & Equity */}
             <div>
                <h3 style={{ borderBottom: '2px solid var(--border)', paddingBottom: '0.5rem', color: 'var(--text-secondary)' }}>الالتزامات وحقوق الملكية</h3>
                
                <h4 style={{ margin: '0.5rem 0 0.25rem 0', color: 'var(--accent-orange)' }}>الالتزامات</h4>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>ذمم موردين (أرصدة دائنة)</span><strong color="var(--accent-red)">{bs.supplier_liabilities.toLocaleString()} ج</strong></div>
                
                <h4 style={{ margin: '1rem 0 0.25rem 0', color: 'var(--accent-green)' }}>حقوق الملكية</h4>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>رأس المال المستثمر</span><strong>{bs.capital_invested.toLocaleString()} ج</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>مسحوبات شخصية (تراكمية)</span><strong style={{color: 'var(--accent-red)'}}>- {bs.drawings.toLocaleString()} ج</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0' }}><span>أرباح مبقاة (تراكمية)</span><strong style={{color: 'var(--accent-green)'}}>+ {bs.retained_earnings.toLocaleString()} ج</strong></div>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', marginTop: '0.5rem', background: 'var(--bg-tertiary)', fontWeight: 'bold' }}>
                   <span style={{color: 'var(--accent-purple)'}}>إجمالي الالتزامات وحقوق الملكية</span>
                   <span style={{color: 'var(--accent-purple)', fontSize: '1.2rem'}}>{(bs.total_liabilities + bs.total_equity).toLocaleString()} ج</span>
                </div>
             </div>
          </div>
        </Card>
      )}

      {/* Orders Table */}
      <h2 style={{ fontSize: '1.25rem', marginTop: '1rem', fontWeight: '600' }}>أحدث الطلبات</h2>
      <Card style={{ padding: '0', overflow: 'hidden' }}>
        {recentOrders.length > 0 ? (
          <Table columns={columns} data={recentOrders} />
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            لا توجد طلبات بعد
          </div>
        )}
      </Card>
    </div>
  );
};
