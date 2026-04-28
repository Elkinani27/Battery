import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Table } from '../../components/ui/Table';
import { Loader, Truck, Plus, FileText, DollarSign } from 'lucide-react';
import { suppliersApi } from '../../api';
import { customAlert } from '../../store/modalStore';

export const Suppliers = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);
  // Payment modal
  const [payModal, setPayModal] = useState({ open: false, supplier: null });
  // Ledger modal
  const [ledger, setLedger] = useState({ open: false, supplier: null, data: [], loading: false });

  const load = async () => {
    setLoading(true);
    try { setSuppliers(await suppliersApi.list()); } catch {}
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const createSupplier = async () => {
    if (!form.name) return customAlert('يرجى إدخال اسم المورد');
    setSubmitting(true);
    try {
      await suppliersApi.create(form);
      customAlert('تم إضافة المورد بنجاح ✅');
      setShowCreate(false);
      setForm({ name: '', phone: '', address: '', notes: '' });
      load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      await suppliersApi.makePayment(payModal.supplier.id, {
        amount: parseFloat(fd.get('amount')),
        method: fd.get('method'),
        description: fd.get('description'),
      });
      customAlert('تم تسجيل الدفعة بنجاح ✅');
      setPayModal({ open: false, supplier: null });
      load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const showLedger = async (supplier) => {
    setLedger({ open: true, supplier, data: [], loading: true });
    try {
      const data = await suppliersApi.getLedger(supplier.id);
      setLedger(p => ({ ...p, data: data || [], loading: false }));
    } catch { setLedger(p => ({ ...p, loading: false })); }
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;

  const totalOwed = suppliers.reduce((s, sup) => s + (Number(sup.balance) || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(135deg, rgba(245,158,11,0.12) 0%, var(--bg-secondary) 100%)', borderBottom: '4px solid var(--accent-orange)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(245,158,11,0.15)', padding: '0.75rem', borderRadius: '12px' }}>
            <Truck size={28} color="var(--accent-orange)" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>إدارة الموردين</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>تتبع الموردين والمستحقات والدفعات</p>
          </div>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setShowCreate(true)}>إضافة مورد</Button>
      </Card>

      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-orange)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>عدد الموردين</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{suppliers.length}</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-red)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي المستحقات</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>{totalOwed.toLocaleString()} ج</div>
        </Card>
      </div>

      {/* Supplier Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
        {suppliers.map(s => (
          <Card key={s.id} style={{ borderTop: '3px solid var(--accent-orange)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ margin: 0 }}>{s.name}</h3>
                {s.phone && <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.25rem' }}>{s.phone}</div>}
              </div>
              <Badge color={Number(s.balance) > 0 ? 'red' : 'green'}>{Number(s.balance) > 0 ? `مستحق: ${Number(s.balance).toLocaleString()} ج` : 'لا مستحقات'}</Badge>
            </div>
            {s.address && <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.5rem' }}>{s.address}</div>}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
              <Button variant="primary" style={{ flex: 1 }} icon={<DollarSign size={14} />} onClick={() => setPayModal({ open: true, supplier: s })}>دفعة</Button>
              <Button variant="outline" style={{ flex: 1 }} icon={<FileText size={14} />} onClick={() => showLedger(s)}>كشف حساب</Button>
            </div>
          </Card>
        ))}
        {suppliers.length === 0 && <div style={{ color: 'var(--text-secondary)', padding: '2rem', textAlign: 'center' }}>لا يوجد موردين — أضف مورد جديد</div>}
      </div>

      {/* Create Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="إضافة مورد جديد">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">اسم المورد *</label><input type="text" className="input-field" value={form.name} onChange={e => setForm(p => ({...p, name: e.target.value}))} placeholder="مثال: شركة الخلايا المصرية" /></div>
          <div className="input-group"><label className="input-label">رقم الهاتف</label><input type="text" className="input-field" value={form.phone} onChange={e => setForm(p => ({...p, phone: e.target.value}))} placeholder="01xxxxxxxxx" /></div>
          <div className="input-group"><label className="input-label">العنوان</label><input type="text" className="input-field" value={form.address} onChange={e => setForm(p => ({...p, address: e.target.value}))} /></div>
          <div className="input-group"><label className="input-label">ملاحظات</label><input type="text" className="input-field" value={form.notes} onChange={e => setForm(p => ({...p, notes: e.target.value}))} /></div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="outline" style={{ flex: 1 }} onClick={() => setShowCreate(false)}>إلغاء</Button>
            <Button variant="primary" style={{ flex: 1 }} onClick={createSupplier} disabled={submitting}>{submitting ? 'جاري...' : 'إضافة'}</Button>
          </div>
        </div>
      </Modal>

      {/* Payment Modal */}
      <Modal isOpen={payModal.open} onClose={() => setPayModal({ open: false, supplier: null })} title={`دفعة لـ: ${payModal.supplier?.name}`}>
        <form onSubmit={handlePayment} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-secondary)' }}>المستحق الحالي:</span>
            <strong style={{ color: 'var(--accent-red)' }}>{Number(payModal.supplier?.balance || 0).toLocaleString()} ج</strong>
          </div>
          <div className="input-group"><label className="input-label">المبلغ</label><input name="amount" type="number" className="input-field" required min="1" step="any" /></div>
          <div className="input-group"><label className="input-label">طريقة الدفع</label>
            <select name="method" className="input-field"><option value="كاش">كاش</option><option value="فودافون كاش">فودافون كاش</option><option value="إنستاباي">إنستاباي</option><option value="تحويل بنكي">تحويل بنكي</option></select>
          </div>
          <div className="input-group"><label className="input-label">ملاحظات</label><input name="description" type="text" className="input-field" placeholder="بيان الدفعة..." /></div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="outline" type="button" style={{ flex: 1 }} onClick={() => setPayModal({ open: false, supplier: null })}>إلغاء</Button>
            <Button variant="primary" type="submit" style={{ flex: 1 }} disabled={submitting}>{submitting ? 'جاري...' : 'تسجيل الدفعة'}</Button>
          </div>
        </form>
      </Modal>

      {/* Ledger Modal */}
      <Modal isOpen={ledger.open} onClose={() => setLedger({ open: false, supplier: null, data: [], loading: false })} title={`كشف حساب: ${ledger.supplier?.name}`} maxWidth="700px">
        {ledger.loading ? <div style={{ textAlign: 'center', padding: '2rem' }}><Loader size={24} style={{ animation: 'spin 1s linear infinite' }} /></div> : (
          ledger.data.length > 0 ? (
            <Table columns={[
              { header: 'التاريخ', render: r => r.created_at ? new Date(r.created_at).toLocaleDateString('ar-EG') : '—' },
              { header: 'النوع', render: r => <Badge color={r.entry_type === 'credit' ? 'red' : 'green'}>{r.entry_type === 'credit' ? 'مستحق' : 'دفعة'}</Badge> },
              { header: 'المبلغ', render: r => <strong style={{ color: r.entry_type === 'credit' ? 'var(--accent-red)' : 'var(--accent-green)' }}>{Number(r.amount).toLocaleString()} ج</strong> },
              { header: 'البيان', render: r => <span style={{ color: 'var(--text-secondary)' }}>{r.description || '—'}</span> },
            ]} data={ledger.data} />
          ) : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد حركات مالية مسجلة</div>
        )}
      </Modal>
    </div>
  );
};
