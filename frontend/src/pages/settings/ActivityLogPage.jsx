import React, { useState, useEffect } from 'react';
import { api } from '../../api';
import { Card } from '../../components/ui/Card';
import { Table } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Activity, Search, RefreshCw } from 'lucide-react';

export const ActivityLogPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    try {
      const qs = filterType ? `?entity_type=${filterType}` : '';
      const data = await api.get(`/activity/${qs}`);
      setLogs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [filterType]);

  const mapActionToColor = (action) => {
    if(action === 'create') return 'green';
    if(action === 'update') return 'blue';
    if(action === 'delete' || action === 'cancelled') return 'red';
    if(action === 'payment') return 'purple';
    if(action === 'consume_materials') return 'amber';
    return 'gray';
  };

  const mapEntityToAr = (entity) => {
    const map = {
      order: 'طلب',
      inventory: 'مخزون',
      partner: 'شريك',
      user: 'مستخدم',
      finance: 'مالية'
    };
    return map[entity] || entity;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Activity size={24} style={{ color: 'var(--accent-blue)' }} />
          سجل نشاط النظام (Audit Log)
        </h1>
        <Button variant="outline" icon={<RefreshCw size={16} />} onClick={loadLogs} disabled={loading}>
          تحديث السجل
        </Button>
      </div>

      <Card>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <select 
            className="input" 
            style={{ maxWidth: '200px' }}
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="">جميع الوحدات</option>
            <option value="order">الطلبات</option>
            <option value="inventory">المخزون</option>
            <option value="finance">المالية</option>
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem' }}>جاري التحميل...</div>
        ) : (
          <Table 
            columns={[
              { 
                header: 'التاريخ والوقت', 
                render: (log) => (
                  <span dir="ltr" style={{ display: 'inline-block', textAlign: 'right' }}>
                    {new Date(log.created_at).toLocaleString('ar-EG', {
                      year: 'numeric', month: '2-digit', day: '2-digit',
                      hour: '2-digit', minute: '2-digit', second: '2-digit'
                    })}
                  </span>
                )
              },
              { header: 'المستخدم', render: (log) => <strong>{log.worker_name}</strong> },
              { 
                header: 'الوحدة', 
                render: (log) => <Badge color="gray">{mapEntityToAr(log.entity_type)} {log.entity_id ? `#${log.entity_id}` : ''}</Badge> 
              },
              { 
                header: 'الإجراء', 
                render: (log) => <Badge color={mapActionToColor(log.action)}>{log.action}</Badge> 
              },
              { 
                header: 'التفاصيل (New Value)', 
                render: (log) => (
                  <div style={{ fontSize: '0.85rem', maxWidth: '300px', maxHeight: '100px', overflowY: 'auto' }}>
                    <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', background: 'transparent' }}>
                      {log.new_value ? JSON.stringify(log.new_value, null, 2) : '—'}
                    </pre>
                  </div>
                )
              }
            ]}
            data={logs} 
          />
        )}
      </Card>
    </div>
  );
};
