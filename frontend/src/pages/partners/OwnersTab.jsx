import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Trash2, Edit3, UserPlus, Wallet, ArrowDownCircle, ArrowUpCircle, Receipt, FileText } from 'lucide-react';
import { IconBtn, InfoRow } from './shared';
import { financeApi, settingsApi } from '../../api';

/* ============================================================
   تبويب الملاك (أصحاب حقوق الملكية) والتفاعلات السريعة
   ============================================================ */

export const OwnersTab = ({
  partners,
  totalCompanyCapital,
  refreshData
}) => {
  const [showPartModal, setShowPartModal] = useState(false);
  const [partForm, setPartForm] = useState({ name: '', is_active: true });
  
  // Financial operation modal state
  const [finModal, setFinModal] = useState({ open: false, type: null, partner: null });
  const [finForm, setFinForm] = useState({ amount: '', description: '', method: 'كاش' });
  const [submitting, setSubmitting] = useState(false);

  // Statement modal
  const [statement, setStatement] = useState(null);

  const [paymentMethods, setPaymentMethods] = useState(['كاش', 'فودافون كاش', 'إنستاباي']);

  React.useEffect(() => {
    settingsApi.getAppSettings().then(settings => {
      const pm = settings.find(s => s.key === 'payment_methods');
      if (pm) {
        try { setPaymentMethods(JSON.parse(pm.value)); }
        catch { setPaymentMethods(pm.value.split(',')); }
      }
    }).catch(() => {});
  }, []);

  const savePartner = async () => {
    if (!partForm.name) return;
    setSubmitting(true);
    try {
      const res = await financeApi.createPartner({
         name: partForm.name,
         total_invested: 0, // backend shouldn't auto add it without cash txn
         share_pct: 0,
         monthly_salary: 0,
         is_active: partForm.is_active !== undefined ? partForm.is_active : true
      });

      const invested = parseFloat(partForm.total_invested) || 0;
      if (invested > 0) {
        await financeApi.injectCapital(res.id, {
          amount: invested,
          method: partForm.method || 'كاش',
          notes: 'رأس مال افتتاحي',
          contribution_date: new Date().toISOString().slice(0,10)
        });
      }

      setShowPartModal(false);
      refreshData();
    } catch (err) {
      customAlert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinSubmit = async (e) => {
    e.preventDefault();
    if (!finForm.amount || parseFloat(finForm.amount) <= 0) return customAlert('أدخل مبلغ صحيح');
    setSubmitting(true);
    try {
      const desc = finForm.description || `عملية ${getFinTitle(finModal.type)}`;
      const payload = {
        amount: parseFloat(finForm.amount),
        method: finForm.method || 'كاش'
      };
      
      const id = finModal.partner.id;
      const today = new Date().toISOString().slice(0,10);

      switch (finModal.type) {
        case 'inject': await financeApi.injectCapital(id, { ...payload, notes: desc, contribution_date: today }); break;
        case 'reduce': await financeApi.reduceCapital(id, { ...payload, reason: desc, reduction_date: today }); break;
        case 'personal': await financeApi.personalWithdrawal(id, { ...payload, notes: desc, withdrawal_date: today, type: 'personal' }); break;
        case 'advance': await financeApi.advanceWithdrawal(id, { ...payload, notes: desc, withdrawal_date: today, type: 'advance' }); break;
      }
      
      setFinModal({ open: false, type: null, partner: null });
      setFinForm({ amount: '', description: '', method: 'كاش' });
      refreshData();
    } catch (err) {
      customAlert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fetchStatement = async (id) => {
    try {
      const data = await financeApi.getPartnerStatement(id);
      setStatement(data);
    } catch (err) {
       customAlert(err.message);
    }
  }

  const getFinTitle = (type) => {
    switch (type) {
      case 'inject': return 'إيداع رأس مال (+)';
      case 'reduce': return 'سحب من رأس المال (-)';
      case 'personal': return 'سحبة شخصية عادية (-)';
      case 'advance': return 'سلفة (تُخصم لاحقاً من أرباحه) (-)';
      default: return '';
    }
  };

  const getFinPrefix = (type) => {
     if (type === 'inject') return '+';
     return '-';
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '1.2rem', margin: 0, color: 'var(--text-primary)' }}>قائمة الملاك (أصحاب حقوق الملكية)</h2>
        <Button variant="primary" icon={<UserPlus size={16} />} onClick={() => { setPartForm({ name: '', is_active: true }); setShowPartModal(true); }} style={{ backgroundColor: 'var(--accent-purple)' }}>
          إضافة شريك جديد
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
        {partners.map(p => {
           const capitalAmount = parseFloat(p.total_invested) || 0;
           const accumulated = parseFloat(p.accumulated_profits) || 0;
           const totalEquity = capitalAmount + accumulated;

           return (
          <Card key={p.id} style={{ borderTop: '3px solid var(--accent-purple)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--accent-purple)' }}>{p.name}</h3>
                <Badge color="purple" style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>حصة الربح: {p.share_pct}%</Badge>
              </div>
              <div style={{ display: 'flex', gap: '0.1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', padding: '0.15rem' }}>
                <IconBtn icon={<FileText size={16} title="كشف حساب المفصل" />} onClick={() => fetchStatement(p.id)} />
              </div>
            </div>

            <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <InfoRow label="القيمة الاستثمارية (رأس ماله)" value={`${capitalAmount.toLocaleString()} ج`} />
              <InfoRow label="الأرباح المتراكمة (حتى تاريخه)" value={`${accumulated.toLocaleString()} ج`} color="var(--accent-green)" />
              <div style={{ padding: '0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', marginTop: '0.25rem' }}>
                 <InfoRow label="إجمالي حقوق المالك" value={`${totalEquity.toLocaleString()} ج`} color="var(--accent-purple)" />
              </div>
            </div>

            {/* Quick Actions grid for Partner */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '1rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
               <Button variant="outline" icon={<ArrowDownCircle size={14} color="var(--accent-green)" />} onClick={() => { setFinForm({amount:'', description:'إيداع رأس مال لزيادة الحصة', method:'كاش'}); setFinModal({ open: true, type: 'inject', partner: p }); }}>إيداع رأس مال</Button>
               <Button variant="outline" icon={<ArrowUpCircle size={14} color="var(--accent-red)" />} onClick={() => { setFinForm({amount:'', description:'سحب من رأس المال الأساسي', method:'كاش'}); setFinModal({ open: true, type: 'reduce', partner: p }); }}>تخفيض رأس مال</Button>
               <Button variant="outline" icon={<Wallet size={14} color="var(--accent-orange)" />} onClick={() => { setFinForm({amount:'', description:'سحبة شخصية من الأرباح المبقاة', method:'كاش'}); setFinModal({ open: true, type: 'personal', partner: p }); }}>سحبة شخصية</Button>
               <Button variant="outline" icon={<Receipt size={14} color="var(--accent-blue)" />} onClick={() => { setFinForm({amount:'', description:'سلفة يتم تصقيتها آخر الشهر', method:'كاش'}); setFinModal({ open: true, type: 'advance', partner: p }); }}>أخذ سلفة</Button>
            </div>
          </Card>
        )})}
      </div>

      {/* Financial Operation Modal */}
      {finModal.open && finModal.partner && (
         <div style={{ position: 'fixed', inset: 0, zIndex: 100, backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setFinModal({open: false, type: null, partner: null})}>
            <div style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', width: '100%', maxWidth: '400px', border: '1px solid var(--border)', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }} onClick={e => e.stopPropagation()}>
               <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>{getFinTitle(finModal.type)}</h3>
               <p style={{ margin: '0 0 1.25rem 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>الشريك: <strong style={{color:'var(--accent-purple)'}}>{finModal.partner.name}</strong></p>
               
               <form onSubmit={handleFinSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div className="input-group">
                     <label className="input-label">المبلغ ({getFinPrefix(finModal.type)} ج)</label>
                     <input name="amount" type="number" className="input-field" placeholder="مثال: 5000" value={finForm.amount} onChange={e => setFinForm(p => ({...p, amount: e.target.value}))} required />
                  </div>
                  <div className="input-group">
                    <label className="input-label">المصدر / الخزينة</label>
                    <select name="method" className="input-field" value={finForm.method} onChange={e => setFinForm(p => ({...p, method: e.target.value}))}>
                      {paymentMethods.map(pm => <option key={pm} value={pm}>{pm}</option>)}
                    </select>
                  </div>
                  <div className="input-group">
                     <label className="input-label">بيان للعملية</label>
                     <input name="description" type="text" className="input-field" value={finForm.description} onChange={e => setFinForm(p => ({...p, description: e.target.value}))} required />
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                     <Button variant="outline" style={{ flex: 1 }} onClick={() => setFinModal({open: false, type: null, partner: null})} type="button">إلغاء</Button>
                     <Button variant="primary" style={{ flex: 1, backgroundColor: 'var(--accent-purple)' }} type="submit" disabled={submitting}>
                       {submitting ? 'جاري التنفيذ...' : 'تأكيد العملية'}
                     </Button>
                  </div>
               </form>
            </div>
         </div>
      )}

      {/* Partner Modal */}
      {showPartModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setShowPartModal(false)}>
          <div style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', width: '100%', maxWidth: '400px', border: '1px solid var(--border)', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 1.25rem 0', color: 'var(--accent-purple)' }}>إضافة مالك جديد للشركة</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <Input label="اسم المالك (المستثمر)" placeholder="مثال: م. أحمد" value={partForm.name || ''} onChange={e => setPartForm(prev => ({...prev, name: e.target.value}))} />
              
              <Input label="رأس المال المبدئي المُضخوخ (ج)" type="number" placeholder="مثال: 50000" value={partForm.total_invested || ''} onChange={e => setPartForm(prev => ({...prev, total_invested: e.target.value}))} />
              
              {(parseFloat(partForm.total_invested) || 0) > 0 && (
                <div className="input-group">
                  <label className="input-label" style={{ marginBottom: '0.25rem', display: 'block', fontSize: '0.85rem' }}>طريقة إيداع رأس المال</label>
                  <select className="input-field" value={partForm.method || 'cash'} onChange={e => setPartForm(p => ({...p, method: e.target.value}))}>
                    {paymentMethods.map(pm => <option key={pm} value={pm}>{pm}</option>)}
                  </select>
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                <Button variant="outline" style={{ flex: 1 }} onClick={() => setShowPartModal(false)}>إلغاء</Button>
                <Button variant="primary" style={{ flex: 1, backgroundColor: 'var(--accent-purple)' }} onClick={savePartner} disabled={!partForm.name || submitting}>{submitting? 'جاري...':'حفظ المالك'}</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Statement Modal */}
      {statement && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setStatement(null)}>
          <div style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', width: '100%', maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto', border: '1px solid var(--border)', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
               <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>كشف حساب الشريك: <span style={{color: 'var(--accent-purple)'}}>{statement.name}</span></h3>
               <Button variant="outline" onClick={() => setStatement(null)}>إغلاق</Button>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 1fr) minmax(200px, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
                <Card style={{ padding: '1rem' }}>
                   <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>إجمالي رأس المال المضخوخ</div>
                   <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{(statement.total_invested || 0).toLocaleString()} ج</div>
                </Card>
                <Card style={{ padding: '1rem' }}>
                   <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>الأرباح المتراكمة المبقاة</div>
                   <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{(statement.accumulated_profits || 0).toLocaleString()} ج</div>
                </Card>
            </div>

            <h4 style={{ margin: '0 0 1rem 0' }}>حركات رأس المال</h4>
            {statement.capital_transactions.length === 0 ? <p style={{color: 'var(--text-secondary)'}}>لا يوجد.</p> : (
               <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '2rem' }}>
                 <thead><tr style={{ background: 'var(--bg-tertiary)' }}><th style={{padding:'0.5rem', textAlign:'right'}}>التاريخ</th><th style={{padding:'0.5rem'}}>المبلغ</th><th style={{padding:'0.5rem'}}>ملاحظات</th></tr></thead>
                 <tbody>
                    {statement.capital_transactions.map((t, i) => (
                       <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{padding:'0.5rem', textAlign:'right'}}>{t.contribution_date}</td>
                          <td style={{padding:'0.5rem', color: t.amount > 0 ? 'var(--accent-green)' : 'var(--accent-red)'}}>{t.amount} ج</td>
                          <td style={{padding:'0.5rem'}}>{t.notes}</td>
                       </tr>
                    ))}
                 </tbody>
               </table>
            )}

            <h4 style={{ margin: '0 0 1rem 0' }}>المسحوبات والسلف (اخر فترة)</h4>
            {statement.withdrawals.length === 0 ? <p style={{color: 'var(--text-secondary)'}}>لا يوجد.</p> : (
               <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                 <thead><tr style={{ background: 'var(--bg-tertiary)' }}><th style={{padding:'0.5rem', textAlign:'right'}}>التاريخ</th><th style={{padding:'0.5rem'}}>النوع</th><th style={{padding:'0.5rem'}}>المبلغ</th><th style={{padding:'0.5rem'}}>مسددة؟</th><th style={{padding:'0.5rem'}}>البيان</th></tr></thead>
                 <tbody>
                    {statement.withdrawals.map((w, i) => (
                       <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{padding:'0.5rem', textAlign:'right'}}>{w.withdrawal_date}</td>
                          <td style={{padding:'0.5rem'}}><Badge>{w.type}</Badge></td>
                          <td style={{padding:'0.5rem', color: 'var(--accent-red)'}}>- {w.amount} ج</td>
                          <td style={{padding:'0.5rem'}}>{w.type === 'advance' ? (w.is_settled ? <Badge color="green">نعم</Badge> : <Badge color="orange">لا</Badge>) : '-'}</td>
                          <td style={{padding:'0.5rem'}}>{w.notes}</td>
                       </tr>
                    ))}
                 </tbody>
               </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
