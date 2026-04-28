import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Table } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import { Plus, Search, Phone, Loader } from 'lucide-react';
import { customersApi, settingsApi } from '../../api';

export const CustomerList = () => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef(null);

  const [settingsData, setSettingsData] = useState({ sources: [], tiers: [] });

  const loadCustomers = async (search) => {
    setLoading(true);
    try {
      const [data, sData] = await Promise.all([
        customersApi.list(0, 100, search || undefined),
        settingsApi.getAppSettings().catch(() => [])
      ]);
      setCustomers(data || []);
      
      const parsedSets = { 
         sources: ['فيسبوك', 'انستجرام', 'تيك توك', 'زيارة مباشرة', 'ترشيح'], 
         tiers: ['عادي', 'VIP', 'جملة', 'موثوق'] 
      };
      
      if (sData && sData.length > 0) {
         try {
            const src = sData.find(s => s.key === 'customer_sources');
            if(src && src.value) {
               try { parsedSets.sources = JSON.parse(src.value); } 
               catch { parsedSets.sources = src.value.split(','); }
            }
            const tr = sData.find(s => s.key === 'customer_tiers');
            if(tr && tr.value) {
               try { parsedSets.tiers = JSON.parse(tr.value); } 
               catch { parsedSets.tiers = tr.value.split(','); }
            }
         } catch(e) {}
      }
      setSettingsData(parsedSets);
    } catch { setCustomers([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadCustomers(); }, []);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => { loadCustomers(searchTerm); }, 400);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const tierBadge = (tier) => {
    switch(tier) {
      case 'vip': return <Badge color="purple">VIP</Badge>;
      case 'gold': return <Badge color="amber">ذهبي</Badge>;
      case 'silver': return <Badge color="blue">فضي</Badge>;
      default: return <Badge color="gray">{tier || 'عادي'}</Badge>;
    }
  };

  const typeMap = { individual: 'فرد', workshop: 'ورشة', company: 'شركة' };

  const columns = [
    { header: 'الاسم', render: (r) => <strong style={{ cursor: 'pointer', color: 'var(--accent-blue)' }} onClick={() => navigate(`/customers/${r.id}`)}>{r.name}</strong> },
    { header: 'الهاتف', render: (r) => <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Phone size={14} style={{ color: 'var(--text-secondary)' }} /> {r.phone || '—'}</span> },
    { header: 'النوع', render: (r) => <Badge color="blue">{typeMap[r.type] || r.type}</Badge> },
    { header: 'المستوى', render: (r) => tierBadge(r.tier) },
  ];

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      await customersApi.create({
        name: fd.get('name'),
        phone: fd.get('phone'),
        type: fd.get('type'),
        source: fd.get('source'),
        tier: fd.get('tier'),
        address: fd.get('address'),
        notes: fd.get('notes'),
      });
      setAddModalOpen(false);
      loadCustomers();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>إدارة العملاء</h1>
        <Button variant="primary" icon={<Plus size={18} />} onClick={() => setAddModalOpen(true)}>
          عميل جديد
        </Button>
      </div>

      <Card style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', padding: '1rem', alignItems: 'center' }}>
        <div style={{ flex: '1', minWidth: '250px', position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', top: '50%', right: '0.75rem', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input
            type="text"
            placeholder="بحث بالاسم أو رقم الهاتف..."
            className="input-field"
            style={{ width: '100%', paddingRight: '2.5rem' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </Card>

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}><Loader size={24} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>
        ) : customers.length > 0 ? (
          <Table columns={columns} data={customers} />
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا يوجد عملاء</div>
        )}
      </Card>

      <Modal isOpen={isAddModalOpen} onClose={() => setAddModalOpen(false)} title="إضافة عميل جديد للمنظومة" maxWidth="650px">
        <form ref={formRef} onSubmit={handleAddCustomer} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label">الاسم الكامل / اسم الورشة</label>
              <input name="name" type="text" className="input-field" placeholder="مثال: ورشة الأمل" required />
            </div>
            <div className="input-group">
              <label className="input-label">رقم الهاتف (الواتساب)</label>
              <input name="phone" type="text" className="input-field" placeholder="01xxxxxxxxx" required />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label">نوع العميل</label>
              <select name="type" className="input-field">
                <option value="individual">فرد</option>
                <option value="workshop">ورشة</option>
                <option value="company">شركة</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">المصدر (كيف عرفنا؟)</label>
              <select name="source" className="input-field" defaultValue="">
                <option value="">-- اختر المصدر --</option>
                {(settingsData.sources || []).map((s, i) => (
                   <option key={i} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label">فئة العميل (Tier)</label>
              <select name="tier" className="input-field" defaultValue="">
                 <option value="">-- اختر الفئة --</option>
                 {(settingsData.tiers || []).map((t, i) => (
                    <option key={i} value={t}>{t}</option>
                 ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">العنوان أو المنطقة</label>
              <input name="address" type="text" className="input-field" placeholder="مثال: مدينة نصر" />
            </div>
          </div>
          <div className="input-group">
            <label className="input-label">ملاحظات دائمية عن العميل</label>
            <textarea name="notes" className="input-field" placeholder="مثال: زبون دائم يتعامل فقط ببطاريات الليثيوم" rows="2"></textarea>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setAddModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري الحفظ...' : 'تسجيل العميل'}</Button>
          </div>
        </form>
      </Modal>

    </div>
  );
};
