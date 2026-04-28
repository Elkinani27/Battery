import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Table } from '../../components/ui/Table';
import { Loader, Shield, TrendingUp } from 'lucide-react';
import { financeApi } from '../../api';

export const ReserveFund = () => {
  const [balance, setBalance] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [bal, hist] = await Promise.all([
          financeApi.getReserveBalance().catch(() => null),
          financeApi.getReserveHistory().catch(() => []),
        ]);
        setBalance(bal);
        setHistory(hist || []);
      } catch { }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Loader size={28} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;

  const totalReserve = balance?.total_balance || balance?.balance || 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
      {/* Balance Card */}
      <Card style={{ textAlign: 'center', padding: '2rem', background: 'linear-gradient(135deg, rgba(34,197,94,0.08), rgba(59,130,246,0.08))', borderBottom: '4px solid var(--accent-green)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <Shield size={24} color="var(--accent-green)" />
          <span style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>رصيد صندوق الاحتياطي الحالي</span>
        </div>
        <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>
          {Number(totalReserve).toLocaleString()} <span style={{ fontSize: '1.25rem' }}>ج</span>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.5rem' }}>
          يُموّل تلقائياً من نسبة الاحتياطي المخصومة في كل تصفية شهرية
        </p>
      </Card>

      {/* History */}
      <div>
        <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <TrendingUp size={20} color="var(--accent-blue)" /> سجل إيداعات الاحتياطي
        </h3>
      </div>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {history.length > 0 ? (
          <Table columns={[
            { header: 'التاريخ', render: r => r.created_at ? new Date(r.created_at).toLocaleDateString('ar-EG') : '—' },
            { header: 'المبلغ', render: r => <strong style={{ color: 'var(--accent-green)' }}>+{Number(r.amount || 0).toLocaleString()} ج</strong> },
            { header: 'المصدر', render: r => <Badge color="blue">{r.source || r.period_label || 'تصفية شهرية'}</Badge> },
            { header: 'ملاحظات', render: r => <span style={{ color: 'var(--text-secondary)' }}>{r.notes || r.description || '—'}</span> },
          ]} data={history} />
        ) : (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            لا توجد إيداعات في صندوق الاحتياطي بعد
          </div>
        )}
      </Card>
    </div>
  );
};
