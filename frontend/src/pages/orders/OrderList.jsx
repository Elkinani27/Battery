import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Table } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Plus, Search, Loader } from 'lucide-react';
import { ordersApi } from '../../api';

export const OrderList = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    try {
      const data = await ordersApi.list(0, 100, statusFilter || undefined);
      setOrders(data || []);
    } catch { setOrders([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadOrders(); }, [statusFilter]);

  const typeMap = { assembly: 'تجميع جديد', repair: 'صيانة', custom: 'مخصص' };

  const getStatusBadge = (status) => {
    switch(status) {
      case 'in_progress': return <Badge color="blue">قيد العمل</Badge>;
      case 'testing': return <Badge color="purple">قيد الفحص</Badge>;
      case 'pending_deposit': return <Badge color="amber">بانتظار العربون</Badge>;
      case 'completed': return <Badge color="green">مكتمل</Badge>;
      case 'delivered': return <Badge color="gray">تم التسليم</Badge>;
      default: return <Badge color="gray">{status}</Badge>;
    }
  };

  const columns = [
    { header: 'رقم التشغيلة', render: (row) => <strong style={{ color: 'var(--accent-blue)', cursor: 'pointer' }} onClick={() => navigate(`/orders/${row.id}`)}>{row.serial_number || '—'}</strong> },
    { header: 'العميل', render: (row) => row.customer_name || '—' },
    { header: 'النوع', render: (row) => <span style={{ color: 'var(--text-secondary)' }}>{typeMap[row.order_type] || row.order_type}</span> },
    { header: 'الحالة', render: (row) => getStatusBadge(row.status) },
    { header: 'المبلغ', render: (row) => `${(row.selling_price || 0).toLocaleString()} ج` },
    { header: 'التاريخ', render: (row) => row.created_at ? new Date(row.created_at).toLocaleDateString('ar-EG') : '—' },
  ];

  const filtered = orders.filter(o =>
    (o.serial_number || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (o.customer_name || '').includes(searchTerm)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'relative' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>إدارة الطلبات</h1>
        <Button variant="primary" icon={<Plus size={18} />} onClick={() => navigate('/orders/new')}>
          طلب جديد (استلام)
        </Button>
      </div>

      <Card style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', padding: '1rem', alignItems: 'center' }}>
        <div style={{ flex: '1', minWidth: '250px', position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', top: '50%', right: '0.75rem', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text" 
            placeholder="بحث برقم التشغيلة أو اسم العميل..." 
            className="input-field"
            style={{ width: '100%', paddingRight: '2.5rem' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select className="input-field" style={{ minWidth: '180px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">كل الحالات</option>
          <option value="in_progress">قيد العمل</option>
          <option value="testing">قيد الفحص</option>
          <option value="pending_deposit">بانتظار العربون</option>
          <option value="completed">مكتمل</option>
          <option value="delivered">تم التسليم</option>
        </select>
      </Card>

      <Card style={{ padding: '0', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}><Loader size={24} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>
        ) : filtered.length > 0 ? (
          <Table columns={columns} data={filtered} />
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد طلبات</div>
        )}
      </Card>

    </div>
  );
};
