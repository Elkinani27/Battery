import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Table } from '../../components/ui/Table';
import { Loader, History } from 'lucide-react';
import { financeApi } from '../../api';

export const DistributionHistory = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await financeApi.getDistributionHistory();
        setHistory(data || []);
      } catch { }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Loader size={28} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
      <div>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><History size={20} color="var(--accent-blue)" /> سجل التصفيات الشهرية السابقة</h3>
        <p style={{ margin: '0.2rem 0 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>جميع التصفيات التي تم اعتمادها وإغلاقها</p>
      </div>

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {history.length > 0 ? (
          <Table columns={[
            { header: 'الفترة', render: r => <Badge color="blue">{r.period_label || r.period_id}</Badge> },
            { header: 'الإيرادات', render: r => <span>{Number(r.total_revenue || 0).toLocaleString()} ج</span> },
            { header: 'صافي الربح', render: r => <strong style={{ color: 'var(--accent-green)' }}>{Number(r.net_profit || 0).toLocaleString()} ج</strong> },
            { header: 'حصة الملاك', render: r => <span style={{ color: 'var(--accent-purple)' }}>{Number(r.partner_pool_amount || 0).toLocaleString()} ج</span> },
            { header: 'حصة طاقم العمل', render: r => <span>{Number(r.employee_pool_amount || 0).toLocaleString()} ج</span> },
            { header: 'الاحتياطي', render: r => <span>{Number(r.reserve_amount || 0).toLocaleString()} ج</span> },
            { header: 'تاريخ الاعتماد', render: r => r.approved_at ? new Date(r.approved_at).toLocaleDateString('ar-EG') : '—' },
          ]} data={history} />
        ) : (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            لا توجد تصفيات سابقة مسجلة بعد
          </div>
        )}
      </Card>
    </div>
  );
};
