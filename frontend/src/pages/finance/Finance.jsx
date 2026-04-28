import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Table } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import { Wallet, Receipt, Plus, CheckCircle, Calculator, Loader, AlertTriangle, XCircle, Info, ArrowRightLeft, Download } from 'lucide-react';
import { financeApi, settingsApi } from '../../api';
import { exportToCSV } from '../../utils/export';

export const Finance = () => {
  const [activeSafe, setActiveSafe] = useState('كاش');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState('overview');
  
  // Data from API
  const [dailyCash, setDailyCash] = useState({});
  const [expenses, setExpenses] = useState([]);
  const [cashHistory, setCashHistory] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState(['كاش', 'فودافون كاش', 'إنستاباي']);


  // Modals state
  const [isCashTransModalOpen, setCashTransModalOpen] = useState(false);
  const [isCloseDrawerModalOpen, setCloseDrawerModalOpen] = useState(false);
  const [isAddExpenseModalOpen, setAddExpenseModalOpen] = useState(false);

  const [isTransferModalOpen, setTransferModalOpen] = useState(false);

  
  const [resultModal, setResultModal] = useState({ open: false, title: '', message: '', type: 'success' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [cashData, expensesData, settingsData, historyData, workersData, salariesData] = await Promise.all([
        financeApi.getDailyCash().catch(() => null),
        financeApi.getExpenses().catch(() => []),
        settingsApi.getAppSettings().catch(() => []),
        financeApi.getCashTransactions(0, 100).catch(() => []),
      ]);
      if (cashData) setDailyCash(cashData);
      setExpenses(expensesData || []);
      setCashHistory(historyData || []);

      
      if (settingsData) {
         const expCatSetting = settingsData.find(s => s.key === 'expense_categories');
         if (expCatSetting && expCatSetting.value) {
            try { setExpenseCategories(JSON.parse(expCatSetting.value)); }
            catch { setExpenseCategories(expCatSetting.value.split(',')); }
         }
         
         const methodsSetting = settingsData.find(s => s.key === 'payment_methods');
         if (methodsSetting && methodsSetting.value) {
             try { 
                 const pm = JSON.parse(methodsSetting.value);
                 setPaymentMethods(pm);
                 if (!pm.includes(activeSafe) && pm.length > 0) setActiveSafe(pm[0]);
             } catch(e) { /* ignore */ }
         }
      }
    } catch { /* fallback */ }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const expenseColumns = [
    { header: 'التاريخ', render: (r) => r.expense_date || '—' },
    { header: 'التصنيف', render: (r) => <Badge color="purple">{r.category || '—'}</Badge> },
    { header: 'طريقة الدفع', render: (r) => <Badge color="blue">{r.method || 'كاش'}</Badge> },
    { header: 'المبلغ', render: (r) => <strong>{(Number(r.amount) || 0).toLocaleString()} ج</strong> },
    { header: 'الوصف', render: (r) => <span style={{ color: 'var(--text-secondary)' }}>{r.description || '—'}</span> },
  ];

  const handleCashTransaction = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      await financeApi.createCashTransaction({
        direction: fd.get('direction'),
        category: 'عام',
        amount: parseFloat(fd.get('amount')),
        method: fd.get('method') || activeSafe,
        description: fd.get('description'),
        txn_date: new Date().toISOString().split('T')[0],
      });
      setCashTransModalOpen(false);
      loadData();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      await financeApi.transferCash({
        source_method: fd.get('source_method'),
        target_method: fd.get('target_method'),
        amount: parseFloat(fd.get('amount')),
        description: fd.get('description'),
        txn_date: new Date().toISOString().split('T')[0],
      });
      setTransferModalOpen(false);
      loadData();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      await financeApi.createExpense({
        category: fd.get('category'),
        amount: parseFloat(fd.get('amount')),
        description: fd.get('description'),
        expense_date: new Date().toISOString().split('T')[0],
        is_recurring: fd.get('is_recurring') === 'on',
        method: fd.get('method') || activeSafe,
      });
      setAddExpenseModalOpen(false);
      loadData();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }

  const dc = dailyCash[activeSafe] || { opening: 0, total_in: 0, total_out: 0, expected_closing: 0 };
  const totalLiquidity = paymentMethods.reduce((acc, m) => acc + (dailyCash[m]?.expected_closing || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(to left, var(--bg-secondary), var(--bg-tertiary))', borderBottom: '4px solid var(--accent-blue)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(59, 130, 246, 0.15)', padding: '0.75rem', borderRadius: '12px' }}>
            <Wallet size={28} color="var(--accent-blue)" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>الإدارة المالية للورشة</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>متابعة الدرج اليومي والمصاريف التشغيلية</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: 'var(--bg-primary)', padding: '0.75rem 1.5rem', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
           <div>
             <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '0.2rem' }}>إجمالي السيولة المتاحة (كل الخزائن)</div>
             <div style={{ fontSize: '1.4rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>
               {totalLiquidity.toLocaleString()} <span style={{fontSize: '1rem', color: 'var(--text-secondary)'}}>ج</span>
             </div>
           </div>
        </div>
      </Card>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
         <button onClick={() => setActiveTab('overview')} style={{ background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit', color: activeTab === 'overview' ? 'var(--accent-blue)' : 'var(--text-secondary)', borderBottom: activeTab === 'overview' ? '2px solid var(--accent-blue)' : '2px solid transparent', whiteSpace: 'nowrap' }}><Calculator size={18}/> تقفيل الخزائن والخارطة</button>
         <button onClick={() => setActiveTab('expenses')} style={{ background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit', color: activeTab === 'expenses' ? 'var(--accent-blue)' : 'var(--text-secondary)', borderBottom: activeTab === 'expenses' ? '2px solid var(--accent-blue)' : '2px solid transparent', whiteSpace: 'nowrap' }}><Receipt size={18}/> المصروفات التشغيلية</button>

         <button onClick={() => setActiveTab('history')} style={{ background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit', color: activeTab === 'history' ? 'var(--accent-blue)' : 'var(--text-secondary)', borderBottom: activeTab === 'history' ? '2px solid var(--accent-blue)' : '2px solid transparent', whiteSpace: 'nowrap' }}><Wallet size={18}/> سجل الحركات المالي (History)</button>
      </div>

      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
          <div style={{ display: 'flex', padding: '4px', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-lg)', width: 'fit-content' }}>
            {paymentMethods.map(safeName => (
              <button key={safeName} onClick={() => setActiveSafe(safeName)}
                style={{ padding: '0.6rem 1.5rem', border: 'none', background: activeSafe === safeName ? 'var(--bg-primary)' : 'transparent', color: activeSafe === safeName ? 'var(--accent-blue)' : 'var(--text-secondary)', fontWeight: activeSafe === safeName ? 'bold' : '500', borderRadius: 'var(--radius-md)', cursor: 'pointer', transition: 'all 0.2s', boxShadow: activeSafe === safeName ? '0 2px 4px rgba(0,0,0,0.05)' : 'none' }}>
                {safeName}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <Card style={{ textAlign: 'center' }}>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>رصيد الفتح (الصباح)</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{(dc.opening || 0).toLocaleString()} ج</div>
            </Card>
            <Card style={{ textAlign: 'center' }}>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي الوارد (+)</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{(dc.total_in || 0).toLocaleString()} ج</div>
            </Card>
            <Card style={{ textAlign: 'center' }}>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي المنصرف (-)</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>{(dc.total_out || 0).toLocaleString()} ج</div>
            </Card>
            <Card style={{ textAlign: 'center', borderColor: 'var(--accent-blue)', borderStyle: 'dashed' }}>
              <div style={{ color: 'var(--accent-blue)', fontSize: '0.85rem', fontWeight: 'bold' }}>
                المتوقع بـ ({activeSafe}) الآن
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: 'var(--accent-blue)' }}>{(dc.expected_closing || 0).toLocaleString()} ج</div>
            </Card>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
             <Button variant="outline" icon={<ArrowRightLeft size={16} />} onClick={() => setTransferModalOpen(true)}>تحويل أرصدة</Button>
             <Button variant="outline" icon={<Wallet size={16} />} onClick={() => setCashTransModalOpen(true)}>تسجيل سحب أو إيداع عام</Button>
             <Button variant="primary" icon={<CheckCircle size={16} />} onClick={() => setCloseDrawerModalOpen(true)}>تقفيل {activeSafe}</Button>
          </div>
        </div>
      )}

      {activeTab === 'expenses' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Receipt size={20} color="var(--accent-blue)" /> سجل المصروفات والنفقات التشغيلية</h3>
              <p style={{ margin: '0.2rem 0 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>كل ما تم صرفه على تشغيل الورشة</p>
            </div>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAddExpenseModalOpen(true)}>إضافة مصروف</Button>
          </div>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {expenses.length > 0 ? <Table columns={expenseColumns} data={expenses} /> : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد مصروفات مسجلة</div>}
          </Card>
        </div>
      )}


      {activeTab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Wallet size={20} color="var(--accent-blue)" /> سجل الحركات المالي بالكامل</h3>
              <p style={{ margin: '0.2rem 0 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>جميع العمليات على كل الخزائن، الوارد والمنصرف</p>
            </div>
            <Button variant="outline" icon={<Download size={16} />} onClick={() => exportToCSV(cashHistory, [
              { key: 'created_at', header: 'التاريخ' }, { key: 'direction', header: 'النوع' }, { key: 'method', header: 'الخزينة' },
              { key: 'category', header: 'القسم' }, { key: 'amount', header: 'المبلغ' }, { key: 'description', header: 'البيان' },
            ], 'financial_history')}>تصدير CSV</Button>
          </div>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {cashHistory.length > 0 ? (
               <Table 
                 columns={[
                    { header: 'التاريخ/الوقت', render: (r) => new Date(r.created_at || r.txn_date).toLocaleString('ar-EG', {dateStyle:'short', timeStyle:'short'}) },
                    { header: 'النوع', render: (r) => r.direction === 'in' ? <Badge color="green">وارد (+)</Badge> : <Badge color="red">منصرف (-)</Badge> },
                    { header: 'الخزينة/الوسيلة', render: (r) => <Badge color="blue">{r.method}</Badge> },
                    { header: 'القسم/التصنيف', render: (r) => <Badge color="purple">{r.category}</Badge> },
                    { header: 'المبلغ', render: (r) => <strong>{(Number(r.amount)||0).toLocaleString()} ج</strong> },
                    { header: 'البيان/الملاحظات', render: (r) => <span style={{ color: 'var(--text-secondary)' }}>{r.description || '—'}</span> }
                 ]} 
                 data={cashHistory} 
               />
            ) : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد حركات مسجلة</div>}
          </Card>
        </div>
      )}

      {/* --- Modals --- */}
      <Modal isOpen={isCashTransModalOpen} onClose={() => setCashTransModalOpen(false)} title="تسجيل حركة في الخزينة (سحب/إيداع)">
        <form onSubmit={handleCashTransaction} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group">
            <label className="input-label">نوع الحركة</label>
            <select name="direction" className="input-field">
              <option value="in">إيداع / وارد نقدي (+)</option>
              <option value="out">سحب / منصرف (-)</option>
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">طريقة الدفع/الخزينة</label>
            <select name="method" className="input-field" defaultValue={activeSafe}>
              {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">المبلغ (ج)</label>
            <input name="amount" type="number" className="input-field" placeholder="مثال: 500" required />
          </div>
          <div className="input-group">
            <label className="input-label">سبب الحركة (ملاحظات)</label>
            <input name="description" type="text" className="input-field" placeholder="مثال: عربون صيانة عميل كذا..." required />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setCashTransModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري...' : 'تسجيل الحركة'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isTransferModalOpen} onClose={() => setTransferModalOpen(false)} title="تحويل أرصدة بين الخزائن">
        <form onSubmit={handleTransfer} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group">
            <label className="input-label">من (سحب)</label>
            <select name="source_method" className="input-field" defaultValue={activeSafe}>
              {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">إلى (إيداع)</label>
            <select name="target_method" className="input-field" defaultValue={paymentMethods.find(m => m !== activeSafe) || ''}>
              {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">المبلغ (ج)</label>
            <input name="amount" type="number" className="input-field" min="1" step="0.01" placeholder="مثال: 500" required />
          </div>
          <div className="input-group">
            <label className="input-label">ملاحظات (اختياري)</label>
            <input name="description" type="text" className="input-field" placeholder="سبب التحويل..." />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setTransferModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري...' : 'تنفيذ التحويل'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isCloseDrawerModalOpen} onClose={() => setCloseDrawerModalOpen(false)} title={`تقفيل حساب (${activeSafe}) لنهاية اليوم`}>
        <form onSubmit={async (e) => { 
          e.preventDefault(); 
          const fd = new FormData(e.target);
          const actual = parseFloat(fd.get('actual_closing'));
          setSubmitting(true);
          try {
            const res = await financeApi.closeDailyDrawer({ actual_closing: actual, method: activeSafe });
            setCloseDrawerModalOpen(false);
            
            const diff = res.discrepancy || 0;
            if (diff === 0) {
              setResultModal({ open: true, title: 'عملية ناجحة', message: 'تم تقفيل الدرج بنجاح! الرصيد مطابق تماماً.', type: 'success' });
            } else if (diff < 0) {
              setResultModal({ open: true, title: 'يوجد عجز', message: `تم التقفيل. تنبيه: يوجد عجز في الدرج قدره ${Math.abs(diff)} ج`, type: 'warning' });
            } else {
              setResultModal({ open: true, title: 'توجد زيادة', message: `تم التقفيل. يوجد زيادة في الدرج قدرها ${diff} ج`, type: 'info' });
            }
            
            loadData();
          } catch (err) {
            setResultModal({ open: true, title: 'خطأ', message: err.message, type: 'error' });
          } finally {
            setSubmitting(false);
          }
        }} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
            <span style={{ color: 'var(--text-secondary)' }}>الرصيد المتوقع بالسيستم:</span>
            <strong style={{ fontSize: '1.25rem', color: 'var(--accent-blue)' }}>{(dc.expected_closing || 0).toLocaleString()} ج</strong>
          </div>
          <div className="input-group">
            <label className="input-label">الرصيد الفعلي (الموجود في الدرج الآن)</label>
            <input name="actual_closing" type="number" className="input-field" placeholder="مثال: 14950" required />
            <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>أي عجز سيتم تسجيله للمراجعة.</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setCloseDrawerModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري...' : 'تأكيد التقفيل'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={resultModal.open} onClose={() => setResultModal(prev => ({ ...prev, open: false }))} title={resultModal.title}>
        <div style={{ padding: '1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          {resultModal.type === 'success' && <CheckCircle size={48} color="var(--accent-green)" />}
          {resultModal.type === 'error' && <XCircle size={48} color="var(--accent-red)" />}
          {resultModal.type === 'warning' && <AlertTriangle size={48} color="orange" />}
          {resultModal.type === 'info' && <Info size={48} color="var(--accent-blue)" />}
          <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>{resultModal.message}</h3>
          <Button variant="primary" onClick={() => setResultModal(prev => ({ ...prev, open: false }))} style={{ marginTop: '1rem', width: '100%' }}>حسنًا، فهمت</Button>
        </div>
      </Modal>

      <Modal isOpen={isAddExpenseModalOpen} onClose={() => setAddExpenseModalOpen(false)} title="إضافة مصروف أو نثرية جديدة">
        <form onSubmit={handleAddExpense} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group">
            <label className="input-label">تصنيف المصروف</label>
            <select name="category" className="input-field" required defaultValue="">
               <option value="" disabled>-- اختر التصنيف --</option>
               {expenseCategories.map((c, i) => (
                 <option key={i} value={c}>{c}</option>
               ))}
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">مصدر الدفع</label>
            <select name="method" className="input-field" defaultValue={activeSafe}>
              {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">المبلغ المدفوع (ج)</label>
            <input name="amount" type="number" className="input-field" placeholder="0" required />
          </div>
          <div className="input-group">
            <label className="input-label">البيان / الوصف الدقيق</label>
            <input name="description" type="text" className="input-field" placeholder="مثال: فاتورة كهرباء شهر أبريل" required />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
            <input name="is_recurring" type="checkbox" /> مصروف ثابت (يتكرر شهرياً)
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setAddExpenseModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري...' : 'إضافة للمصروفات'}</Button>
          </div>
        </form>
      </Modal>


    </div>
  );
};
