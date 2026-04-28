import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Table } from '../../components/ui/Table';
import { Wallet, CheckCircle, XCircle } from 'lucide-react';
import { financeApi } from '../../api';
import { customAlert } from '../../store/modalStore';

/* ============================================================
   تبويب الرواتب والسلف — صرف ومتابعة رواتب الفريق
   ============================================================ */

export const SalariesTab = ({ workers, salariesList, paymentMethods, refreshData }) => {
  const [submitting, setSubmitting] = useState(false);
  const [salaryModal, setSalaryModal] = useState({ open: false, worker: null });
  const [resultModal, setResultModal] = useState({ open: false, message: '', type: 'success' });

  const handlePaySalary = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      await financeApi.paySalary({
        worker_id: salaryModal.worker?.id,
        amount: parseFloat(fd.get('amount')),
        method: fd.get('method'),
        notes: fd.get('notes')
      });
      setSalaryModal({ open: false, worker: null });
      setResultModal({ open: true, message: 'تم صرف الراتب/السلفة بنجاح وتحديث الخزينة ✅', type: 'success' });
      refreshData();
    } catch (err) {
      setResultModal({ open: true, message: err.message || 'خطأ أثناء الصرف', type: 'error' });
    } finally { setSubmitting(false); }
  };

  const activeWorkers = (workers || []).filter(w => w.is_active !== false);
  const methods = paymentMethods || ['كاش', 'فودافون كاش', 'إنستاباي'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>

      {/* Worker Salary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
        {activeWorkers.map(worker => (
          <Card key={worker.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderLeft: '4px solid var(--accent-blue)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h4 style={{ margin: '0 0 0.25rem 0' }}>{worker.name}</h4>
                <Badge color="blue">{worker.role || 'عضو فريق'}</Badge>
              </div>
            </div>
            <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>الراتب الأساسي</span>
              <strong style={{ fontSize: '1rem' }}>{Number(worker.base_salary || 0).toLocaleString()} ج</strong>
            </div>
            <Button variant="primary" style={{ width: '100%', marginTop: '0.25rem' }} onClick={() => setSalaryModal({ open: true, worker })} icon={<Wallet size={16} />}>
              صرف سلفة / راتب
            </Button>
          </Card>
        ))}
        {activeWorkers.length === 0 && <div style={{ color: 'var(--text-secondary)' }}>لا يوجد موظفين حالياً</div>}
      </div>

      {/* Salary History Table */}
      <h4 style={{ margin: '1rem 0 0 0', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>سجل الرواتب المنصرفة</h4>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {(salariesList || []).length > 0 ? (
           <Table 
             columns={[
                { header: 'التاريخ', render: (r) => r.txn_date },
                { header: 'الموظف', render: (r) => <strong>{r.worker_name}</strong> },
                { header: 'المبلغ', render: (r) => <span style={{ color: 'var(--accent-red)', fontWeight: 'bold' }}>{Number(r.amount).toLocaleString()} ج</span> },
                { header: 'وسيلة الدفع', render: (r) => <Badge color="gray">{r.method}</Badge> },
                { header: 'ملاحظات', render: (r) => <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{r.description || '—'}</span> }
             ]} 
             data={salariesList || []} 
           />
        ) : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد رواتب منصرفة مسجلة</div>}
      </Card>

      {/* Salary Modal */}
      <Modal isOpen={salaryModal.open} onClose={() => setSalaryModal({ open: false, worker: null })} title={`صرف راتب/سلفة: ${salaryModal.worker?.name}`}>
        <form onSubmit={handlePaySalary} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-secondary)' }}>الراتب الأساسي:</span>
            <strong>{Number(salaryModal.worker?.base_salary || 0).toLocaleString()} ج</strong>
          </div>
          <div className="input-group"><label className="input-label">طريقة الدفع</label>
            <select name="method" className="input-field" defaultValue="كاش">{methods.map(m => <option key={m} value={m}>{m}</option>)}</select>
          </div>
          <div className="input-group"><label className="input-label">المبلغ المصروف (ج)</label>
            <input name="amount" type="number" className="input-field" defaultValue={salaryModal.worker?.base_salary || 0} required min="1" step="any" />
          </div>
          <div className="input-group"><label className="input-label">ملاحظات</label>
            <input name="notes" type="text" className="input-field" placeholder="مثال: راتب شهر 4..." required />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button variant="outline" onClick={() => setSalaryModal({ open: false, worker: null })} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري...' : 'اعتماد الصرف'}</Button>
          </div>
        </form>
      </Modal>

      {/* Result Modal */}
      <Modal isOpen={resultModal.open} onClose={() => setResultModal(p => ({...p, open: false}))} title="نتيجة العملية">
        <div style={{ padding: '1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          {resultModal.type === 'success' ? <CheckCircle size={48} color="var(--accent-green)" /> : <XCircle size={48} color="var(--accent-red)" />}
          <h3 style={{ margin: 0 }}>{resultModal.message}</h3>
          <Button variant="primary" onClick={() => setResultModal(p => ({...p, open: false}))} style={{ marginTop: '0.5rem', width: '100%' }}>حسنًا</Button>
        </div>
      </Modal>
    </div>
  );
};
