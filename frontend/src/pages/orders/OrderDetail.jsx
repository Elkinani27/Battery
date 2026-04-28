import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Table } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import {
  Settings, PenTool, CheckCircle, Image as ImageIcon, Loader,
  FileText, Plus, DollarSign, AlertTriangle, Battery, Cpu, Zap, Hash,
  ShieldCheck, ShieldX, Package, CreditCard, XCircle, Printer, FileSignature
} from 'lucide-react';
import { inventoryApi, ordersApi, invoicesApi } from '../../api';
import { buildDisplayName } from '../../utils/buildDisplayName';

/* ── NotesEditor — editable notes with save ── */
const NotesEditor = ({ order, onSaved }) => {
  const cleanNotes = (order.notes || '').replace(/\[(?:CELL|PROFIT|MAXAMP|DRAW):[^\]]+\]/g, '').trim();
  const [text, setText] = useState(cleanNotes);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      // Preserve metadata tags, append user text
      const metaTags = (order.notes || '').match(/\[(?:CELL|PROFIT|MAXAMP|DRAW):[^\]]+\]/g) || [];
      const newNotes = (metaTags.join(' ') + ' ' + text).trim();
      await ordersApi.update(order.id, { notes: newNotes });
      customAlert('تم حفظ الملاحظات ✅');
      if (onSaved) onSaved();
    } catch (err) { customAlert(err.message || 'خطأ أثناء الحفظ'); }
    finally { setSaving(false); }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <textarea value={text} onChange={e => setText(e.target.value)} placeholder="أضف ملاحظات للطلب..." rows={5} className="input-field" style={{ resize: 'vertical', minHeight: '100px', fontFamily: 'inherit' }} />
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="primary" onClick={save} disabled={saving}>{saving ? 'جاري الحفظ...' : 'حفظ الملاحظات'}</Button>
      </div>
    </div>
  );
};

// ── Voltage per cell by chemistry ─────────────────
const CHEMISTRY_VOLTAGE = {
  NMC: 3.7,
  LiFePO4: 3.2,
};

// ── Payment status labels & colors ────────────────
export const PAYMENT_MAP = {
  unpaid: { label: 'غير مدفوع', color: 'red', icon: ShieldX },
  partial: { label: 'مدفوع جزئياً', color: 'amber', icon: CreditCard },
  paid: { label: 'مدفوع بالكامل', color: 'green', icon: ShieldCheck },
};


const OrderPayments = ({ orderId, sellingPrice, onPaymentAdded }) => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState(['كاش', 'فودافون كاش', 'إنستاباي', 'تحويل بنكي']);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const [res, settings] = await Promise.all([
        ordersApi.getPayments(orderId),
        import('../../api').then(m => m.settingsApi.getAppSettings())
      ]);
      setPayments(res || []);
      
      const pmSetting = (settings || []).find(s => s.key === 'payment_methods');
      if (pmSetting && pmSetting.value) {
         try { setPaymentMethods(JSON.parse(pmSetting.value)); } catch(e){}
      }
    } catch(err) {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPayments(); }, [orderId]);

  const handleAddPayment = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const amount = parseFloat(fd.get('amount'));
    if (amount <= 0) return customAlert('المبلغ يجب أن يكون أكبر من صفر');
    setSubmitting(true);
    try {
      await ordersApi.addPayment(orderId, {
        amount,
        method: fd.get('method'),
        payment_type: fd.get('payment_type'),
        notes: fd.get('notes')
      });
      setModalOpen(false);
      loadPayments();
      if (onPaymentAdded) onPaymentAdded();
    } catch(err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div>جاري جلب الدفعات...</div>;

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const remaining = Math.max(0, sellingPrice - totalPaid);
  const progressPercent = sellingPrice > 0 ? Math.min(100, Math.round((totalPaid / sellingPrice) * 100)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>سجل الدفعات</h3>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', gap: '1rem' }}>
            <span>سعر البيع: <strong style={{ color: 'var(--text-primary)' }}>{sellingPrice} ج</strong></span>
            <span>المُسدد: <strong style={{ color: 'var(--accent-green)' }}>{totalPaid} ج</strong></span>
            <span>المتبقي: <strong style={{ color: 'var(--accent-red)' }}>{remaining} ج</strong></span>
          </div>
        </div>
        {remaining > 0 && (
          <Button variant="primary" icon={<DollarSign size={16} />} onClick={() => setModalOpen(true)}>
            تسجيل دفعة
          </Button>
        )}
      </div>

      {sellingPrice > 0 && (
        <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '4px', overflow: 'hidden' }}>
          <div style={{ width: `${progressPercent}%`, height: '100%', backgroundColor: progressPercent === 100 ? 'var(--accent-green)' : 'var(--accent-blue)', transition: 'width 0.3s' }}></div>
        </div>
      )}

      {payments.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', border: '1px dashed var(--border)', borderRadius: 'var(--radius-md)' }}>
          لم يتم تسجيل أي دفعات لهذا الطلب حتى الآن.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {payments.map(p => (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--bg-secondary)' }}>
              <div>
                <div style={{ fontWeight: '600', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {p.amount} ج
                  <Badge color="blue">{p.type === 'deposit' ? 'عربون' : p.type === 'final' ? 'نهائي' : 'دفعة مرحلية'}</Badge>
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {new Date(p.paid_at).toLocaleString('ar-EG')} - {p.method === 'cash' ? 'كاش' : p.method}
                </div>
                {p.notes && <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>ملاحظات: {p.notes}</div>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setModalOpen(false)} title="تسجيل دفعة للطلب">
        <form onSubmit={handleAddPayment} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group">
            <label className="input-label">المبلغ المُسدد</label>
            <input name="amount" type="number" className="input-field" step="0.01" min="1" max={remaining} placeholder="أدخل المبلغ..." required />
          </div>
          <div className="input-group">
            <label className="input-label">نوع الدفعة</label>
            <select name="payment_type" className="input-field" required>
              <option value="deposit">عربون (دفعة أولى)</option>
              <option value="partial">دفعة مرحلية</option>
              <option value="final">دفعة نهائية (تسليم)</option>
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">طريقة الدفع</label>
            <select name="method" className="input-field" required>
              {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">ملاحظات (اختياري)</label>
            <input name="notes" type="text" className="input-field" />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" type="button" onClick={() => setModalOpen(false)} style={{ flex: 1 }}>إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting} style={{ flex: 1, backgroundColor: 'var(--accent-green)' }}>تأكيد الدفع</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const OrderBOM = ({ orderId, order, canConsume, onConsumed }) => {
  const [materials, setMaterials] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);
  const [consumedItems, setConsumedItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [loadingItems, setLoadingItems] = useState(true);

  // Custom searchable dropdown state
  const [bomSearch, setBomSearch] = useState('');
  const [isBomDropdownOpen, setBomDropdownOpen] = useState(false);
  const [selectedBomItem, setSelectedBomItem] = useState(null);
  const [bomQty, setBomQty] = useState(1);

  const allBomItems = materials.map(m => {
      const displayName = buildDisplayName(m, categories);
      return { ...m, _type: 'material', _displayName: displayName, _label: `(صنف) ${displayName} - المتاح: ${m.stock_qty}` };
  });
  const filteredBomItems = allBomItems.filter(item => 
    (item._displayName || item.name).toLowerCase().includes(bomSearch.toLowerCase()) || 
    item._label.toLowerCase().includes(bomSearch.toLowerCase())
  );

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [mRes, bRes, catRes] = await Promise.all([
          inventoryApi.getMaterials(true),
          ordersApi.getBOM(orderId),
          inventoryApi.getCategories().catch(() => [])
        ]);
        setMaterials(mRes || []);
        setConsumedItems(bRes || []);
        setCategories(catRes || []);

        // Auto-select cell from hidden notes if no items consumed yet
        if ((!bRes || bRes.length === 0) && order?.notes && order.total_cells > 0) {
           const match = order.notes.match(/\[CELL:(\d+)\]/);
           if (match) {
              const cellId = parseInt(match[1]);
              const cellMatch = (mRes || []).find(c => c.id === cellId);
              if (cellMatch) {
                 setSelectedItems([{
                   type: 'material',
                   id: cellMatch.id,
                   name: buildDisplayName(cellMatch, catRes || []),
                   qty: order.total_cells,
                   stock: cellMatch.stock_qty
                 }]);
              }
           }
        }

      } catch(err) {} finally { setLoadingItems(false); }
    };
    fetchData();
  }, [orderId, order]);

  const handleAddBomItem = (e) => {
    e.preventDefault();
    if (!selectedBomItem) return customAlert('الرجاء اختيار عنصر من المخزون');
    const qty = parseInt(bomQty);
    if (!qty || qty <= 0) return customAlert('الكمية يجب أن تكون أكبر من صفر');
    
    const type = selectedBomItem._type;
    const id = selectedBomItem.id;
    const stock = selectedBomItem.stock_qty;
    const name = selectedBomItem._displayName || selectedBomItem.name;

    if (qty > stock) return customAlert(`الكمية المطلوبة أكبر من المتاح (${stock})`);

    const existing = selectedItems.find(i => i.type === type && i.id === id);
    if (existing) {
      if (existing.qty + qty > stock) return customAlert('الكمية الإجمالية تتجاوز المخزون!');
      setSelectedItems(selectedItems.map(i => i === existing ? { ...i, qty: i.qty + qty } : i));
    } else {
      setSelectedItems([...selectedItems, { type, id, qty, name, stock }]);
    }
    
    setSelectedBomItem(null);
    setBomSearch('');
    setBomQty(1);
  };

  const removeItem = (idx) => {
    setSelectedItems(selectedItems.filter((_, i) => i !== idx));
  };

  const handleConsume = async () => {
    if (selectedItems.length === 0) return customAlert('القائمة فارغة');
    if (!window.confirm('هل أنت متأكد من خصم هذه المواد من المخزون بشكل نهائي؟ (سيتم تحديث التكلفة)')) return;
    
    setSubmitting(true);
    try {
      const payload = {
        items: selectedItems.map(item => ({
          material_id: item.id,
          quantity: item.qty,
        })),
      };
      await ordersApi.consumeMaterials(orderId, payload);
      customAlert('تم خصم المواد بنجاح.');
      const newBom = await ordersApi.getBOM(orderId);
      setConsumedItems(newBom || []);
      setSelectedItems([]);
      if(onConsumed) onConsumed();
    } catch(err) {
      customAlert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingItems) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>جاري تحميل البيانات...</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* ── Warning when can't consume ── */}
      {!canConsume && consumedItems.length === 0 && (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.1)', borderRadius: 'var(--radius-md)', border: '1px solid #f59e0b' }}>
          <AlertTriangle size={32} style={{ margin: '0 auto 1rem', display: 'block' }} />
          لا يمكن خصم المواد حالياً. يجب أن يكون الطلب "قيد العمل" أو بمرحلة أبعد.
        </div>
      )}

      {/* ── Consumed Elements Table (always visible if data exists) ── */}
      {consumedItems.length > 0 && (
        <Card style={{ border: '1px solid var(--accent-green)' }}>
          <h4 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent-green)' }}>
            <CheckCircle size={18} />
            الخامات المخصومة فعلياً من المخزون
          </h4>
          <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
            <thead style={{ borderBottom: '1px solid var(--border)', backgroundColor: 'var(--bg-tertiary)' }}>
              <tr>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>النوع</th>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>الصنف</th>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>الكمية</th>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>تكلفة الوحدة</th>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {consumedItems.map((item, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.75rem 1rem' }}>{item.type === 'cell' ? 'خلية' : 'مادة'}</td>
                  <td style={{ padding: '0.75rem 1rem', fontWeight: '500' }}>{item.name}</td>
                  <td style={{ padding: '0.75rem 1rem' }}>{item.quantity}</td>
                  <td style={{ padding: '0.75rem 1rem' }}>{item.unit_cost.toLocaleString()} ج</td>
                  <td style={{ padding: '0.75rem 1rem', color: 'var(--accent-green)', fontWeight: 'bold' }}>{item.total_cost.toLocaleString()} ج</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ padding: '1rem', marginTop: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: '600' }}>إجمالي التكلفة المخصومة:</span>
            <span style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>
              {consumedItems.reduce((acc, curr) => acc + curr.total_cost, 0).toLocaleString()} ج
            </span>
          </div>
        </Card>
      )}

      <Card style={{ backgroundColor: 'var(--bg-tertiary)' }}>
        <h4 style={{ margin: '0 0 1rem 0' }}>إضافة عناصر لخصمها</h4>
        <form onSubmit={handleAddBomItem} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          
          <div className="input-group" style={{ flex: '1 1 300px', position: 'relative' }}>
            <label className="input-label">العنصر (خلايا / خامات)</label>
            {!selectedBomItem ? (
              <>
                <input 
                  type="text" 
                  className="input-field" 
                  style={{ width: '100%' }} 
                  placeholder="ابحث عن اسم الخلية أو الخامة للفلترة..." 
                  value={bomSearch} 
                  onChange={(e) => { setBomSearch(e.target.value); setBomDropdownOpen(true); }} 
                  onFocus={() => setBomDropdownOpen(true)} 
                  onBlur={() => setTimeout(() => setBomDropdownOpen(false), 200)} 
                  required 
                />
                {isBomDropdownOpen && filteredBomItems.length > 0 && (
                  <div style={{ position: 'absolute', top: '100%', right: 0, left: 0, backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', marginTop: '0.25rem', zIndex: 20, maxHeight: '250px', overflowY: 'auto', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)' }}>
                    {filteredBomItems.map((item, idx) => (
                      <div key={`${item._type}_${item.id}_${idx}`} onMouseDown={(e) => { 
                        e.preventDefault(); 
                        setSelectedBomItem(item); 
                        setBomSearch(''); 
                        setBomDropdownOpen(false);
                      }}
                        style={{ padding: '0.75rem 1rem', cursor: 'pointer', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}
                        onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                        onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <span style={{ fontWeight: '600' }}>{item._displayName || item.name}</span>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>المتاح: <strong style={{ color: item.stock_qty > 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}>{item.stock_qty}</strong> | {item._type === 'cell' ? 'خلية' : 'خامة'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.7rem 1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--accent-green)' }}>
                <span><strong>{selectedBomItem._displayName || selectedBomItem.name}</strong> <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>(المتاح: {selectedBomItem.stock_qty})</span></span>
                <Button variant="outline" type="button" onClick={() => setSelectedBomItem(null)} style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}>تغيير</Button>
              </div>
            )}
          </div>

          <div className="input-group" style={{ width: '100px' }}>
            <label className="input-label">الكمية</label>
            <input 
              name="qty" 
              type="number" 
              min="1" 
              value={bomQty} 
              onChange={(e) => setBomQty(e.target.value)} 
              className="input-field" 
              required 
            />
          </div>
          <Button variant="outline" type="submit" icon={<Plus size={16} />} disabled={!selectedBomItem}>إضافة للقائمة</Button>
        </form>
      </Card>

      {selectedItems.length > 0 && (
        <Card>
          <h4 style={{ margin: '0 0 1rem 0' }}>القائمة المؤقتة (لم تُخصم بعد)</h4>
          <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right', marginTop: '1rem' }}>
            <thead style={{ borderBottom: '1px solid var(--border)', backgroundColor: 'var(--bg-tertiary)' }}>
              <tr>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>النوع</th>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>الصنف</th>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>الكمية</th>
                <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {selectedItems.map((item, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.75rem 1rem' }}>{item.type === 'cell' ? 'خلية' : 'مادة'}</td>
                  <td style={{ padding: '0.75rem 1rem' }}>{item.name}</td>
                  <td style={{ padding: '0.75rem 1rem' }}>{item.qty}</td>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <Button variant="outline" style={{ color: 'var(--accent-red)', borderColor: 'var(--accent-red)', padding: '0.25rem 0.5rem' }} onClick={() => removeItem(idx)}>حذف</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem' }}>
            {!canConsume && (
              <span style={{ color: '#f59e0b', fontSize: '0.85rem' }}>
                <AlertTriangle size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '0.25rem' }} />
                الخصم متاح فقط للطلبات قيد العمل
              </span>
            )}
            <Button 
              variant="primary" 
              style={{ 
                backgroundColor: canConsume ? '#f59e0b' : 'var(--bg-tertiary)', 
                borderColor: canConsume ? '#f59e0b' : 'var(--border)',
                color: canConsume ? '#fff' : 'var(--text-secondary)',
                cursor: canConsume ? 'pointer' : 'not-allowed'
              }} 
              onClick={handleConsume} 
              disabled={submitting || !canConsume}
            >
              {submitting ? 'جاري الخصم...' : 'خصم من المخزون بشكل نهائي'}
            </Button>
          </div>
        </Card>
      )}
      
    </div>
  );
};


export const OrderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('info');
  const [isStatusModalOpen, setStatusModalOpen] = useState(false);
  const [isDeliverModalOpen, setDeliverModalOpen] = useState(false);
  const [isCancelModalOpen, setCancelModalOpen] = useState(false);
  const [isInvoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedNewStatus, setSelectedNewStatus] = useState('');

  const loadOrder = async () => {
    setLoading(true);
    try {
      const data = await ordersApi.get(id);
      setOrder(data);
    } catch { navigate('/orders'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadOrder(); }, [id]);

  const typeMap = { assembly: 'تجميع جديد', repair: 'صيانة', custom: 'مخصص' };

  const getStatusBadge = (status) => {
    switch(status) {
      case 'in_progress': return <Badge color="blue">قيد العمل</Badge>;
      case 'testing': return <Badge color="purple">قيد الفحص</Badge>;
      case 'pending_deposit': return <Badge color="amber">بانتظار العربون</Badge>;
      case 'completed': return <Badge color="green">مكتمل</Badge>;
      case 'delivered': return <Badge color="gray">تم التسليم</Badge>;
      case 'cancelled': return <Badge color="red">ملغي</Badge>;
      case 'warranty': return <Badge color="purple">ضمان</Badge>;
      case 'returned': return <Badge color="red">مرتجع</Badge>;
      default: return <Badge color="gray">{status}</Badge>;
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const newStatus = fd.get('status');
    setSubmitting(true);
    try {
      await ordersApi.update(id, { status: newStatus });
      setStatusModalOpen(false);
      loadOrder();
      customAlert('تم تحديث حالة الطلب بنجاح ✅');
    } catch (err) {
      customAlert(err.message);
    }
    finally { setSubmitting(false); }
  };

  const handleDeliver = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await ordersApi.update(id, { status: 'delivered' });
      setDeliverModalOpen(false);
      loadOrder();
      customAlert('تم تسليم الطلب بنجاح ✅');
    } catch (err) {
      customAlert(err.message);
    }
    finally { setSubmitting(false); }
  };

  const handleCancelOrder = async () => {
    setSubmitting(true);
    try {
      await ordersApi.update(id, { status: 'cancelled' });
      setCancelModalOpen(false);
      loadOrder();
      customAlert('تم إلغاء الطلب ✅');
    } catch (err) {
      customAlert(err.message);
    }
    finally { setSubmitting(false); }
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const total = parseFloat(fd.get('total_amount'));
    const initial = parseFloat(fd.get('amount_paid_initially')) || 0;
    if (!(total > 0)) return customAlert('قيمة الفاتورة يجب أن تكون أكبر من صفر');
    if (initial < 0) return customAlert('الدفعة الأولية لا يمكن أن تكون سالبة');
    if (initial > total) return customAlert('الدفعة الأولية أكبر من قيمة الفاتورة');
    setSubmitting(true);
    try {
      const inv = await invoicesApi.create({
        order_id: parseInt(id),
        total_amount: total,
        payment_type: fd.get('payment_type'),
        invoice_date: fd.get('invoice_date'),
        amount_paid_initially: initial,
        initial_payment_method: fd.get('initial_payment_method'),
        notes: fd.get('notes') || null,
      });
      setInvoiceModalOpen(false);
      customAlert(`تم إصدار الفاتورة ${inv.invoice_number} ✅`);
      loadOrder();
    } catch (err) {
      customAlert(err.message || 'تعذّر إصدار الفاتورة');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs = [
    { id: 'info', label: 'المعلومات الأساسية' },
    { id: 'payments', label: 'الدفعات والمالية' },
    { id: 'bom', label: 'الخلايا والمواد' },
    { id: 'logs', label: 'سجل العمل' },
    { id: 'photos', label: 'الصور' },
    { id: 'notes', label: 'ملاحظات' }
  ];

  if (loading || !order) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }

  const status = order.status?.value || order.status || '';
  const paymentStatus = order.payment_status?.value || order.payment_status || 'unpaid';
  const sellingPrice = Number(order.selling_price) || 0;
  const actualMaterialCost = Number(order.material_cost) || 0;
  const laborCost = Number(order.labor_cost) || 0;
  const totalCost = Number(order.total_cost) || 0;
  const computedProfit = sellingPrice - totalCost;

  const profitMatch = order.notes?.match(/\[PROFIT:(-?\d+(?:\.\d+)?)\]/);
  const hiddenExpectedProfit = profitMatch ? parseFloat(profitMatch[1]) : null;

  const maxAmpMatch = order.notes?.match(/\[MAXAMP:([\d.]+)\]/);
  const packMaxAmps = maxAmpMatch ? parseFloat(maxAmpMatch[1]) : null;

  const drawMatch = order.notes?.match(/\[DRAW:([\d.]+)\]/);
  const targetDrawCurrent = drawMatch ? parseFloat(drawMatch[1]) : null;

  // ── Pack info calculations ──
  const seriesCount = order.series_count || 0;
  const parallelCount = order.parallel_count || 0;
  const totalCells = order.total_cells || (seriesCount * parallelCount) || 0;
  const packConfig = order.pack_config || (seriesCount && parallelCount ? `${seriesCount}S${parallelCount}P` : '—');
  
  let bmsRecommendation = '—';
  if (seriesCount) {
    if (!targetDrawCurrent) {
      bmsRecommendation = `${seriesCount}S BMS`;
    } else {
      const staticAmps = Math.ceil(targetDrawCurrent * 1.3);
      const dynamicAmps = Math.ceil(targetDrawCurrent * 1.5);
      bmsRecommendation = `${seriesCount}S BMS (ثابت: ${staticAmps}A | حركي: ${dynamicAmps}A)`;
    }
  }
  
  // Chemistries info
  const chemistryNominal = CHEMISTRY_VOLTAGE[order.chemistry_used] || 3.7;
  const chemistryMaxVoltage = order.chemistry_used === 'LiFePO4' ? 3.65 : 4.2;
  const chemistryMinVoltage = order.chemistry_used === 'LiFePO4' ? 2.5 : 2.8;

  const nominalVoltage = seriesCount ? (seriesCount * chemistryNominal).toFixed(1) : '—';
  const maxVoltage = seriesCount ? (seriesCount * chemistryMaxVoltage).toFixed(1) : '—';
  const minVoltage = seriesCount ? (seriesCount * chemistryMinVoltage).toFixed(1) : '—';

  // ── Delivery readiness checks ──
  const isPaid = paymentStatus === 'paid';
  const hasMaterialsConsumed = actualMaterialCost > 0; // Proxy check (actual check done by backend)
  const canDeliver = isPaid && hasMaterialsConsumed;
  const isCancelled = status === 'cancelled';
  const isDelivered = status === 'delivered';
  const canCancel = !isCancelled && !isDelivered;

  // ── Status transition warnings ──
  const getStatusWarning = (targetStatus) => {
    if (targetStatus === 'in_progress' && status === 'pending_deposit') {
      if (paymentStatus === 'unpaid') {
        return { type: 'error', message: 'لا يمكن بدء العمل قبل دفع العربون — سجّل دفعة أولاً' };
      }
      if (sellingPrice <= 0) {
        return { type: 'error', message: 'يجب تحديد سعر البيع قبل بدء العمل' };
      }
    }
    return null;
  };

  const statusWarning = getStatusWarning(selectedNewStatus);

  // ── Payment info ──
  const paymentInfo = PAYMENT_MAP[paymentStatus] || PAYMENT_MAP.unpaid;
  const PaymentIcon = paymentInfo.icon;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* ══════ Cancelled Banner ══════ */}
      {isCancelled && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '1rem',
          padding: '1rem 1.25rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'rgba(239,68,68,0.1)',
          border: '1px solid var(--accent-red)',
        }}>
          <XCircle size={24} style={{ color: 'var(--accent-red)', flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: '700', color: 'var(--accent-red)', fontSize: '1rem' }}>هذا الطلب ملغي</div>
            {hasMaterialsConsumed && (
              <div style={{ fontSize: '0.85rem', color: 'var(--accent-orange)', marginTop: '0.25rem' }}>
                ⚠ تم خصم مواد بقيمة {actualMaterialCost.toLocaleString()} ج — تحتاج عملية إرجاع مستقلة
              </div>
            )}
          </div>
          <Badge color="red" style={{ fontSize: '0.9rem' }}>ملغي</Badge>
        </div>
      )}

      {/* ══════ Header ══════ */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>{order.serial_number || `طلب #${id}`}</h1>
            {getStatusBadge(status)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
            <span>النوع: {typeMap[order.order_type] || order.order_type}</span>
            <span>|</span>
            <span>السعر: <strong>{sellingPrice.toLocaleString()} ج</strong></span>
            <span>|</span>
            {/* ── Payment Status Badge ── */}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <PaymentIcon size={14} />
              <Badge color={paymentInfo.color}>{paymentInfo.label}</Badge>
            </span>
          </div>
          {/* ── Pack Config Subtitle ── */}
          {packConfig !== '—' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Battery size={13} /> {packConfig}
              </span>
              <span>•</span>
              <span>{totalCells} خلية</span>
              <span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Cpu size={13} /> {bmsRecommendation}
              </span>
              <span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Zap size={13} /> {nominalVoltage}V
              </span>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {!isCancelled && (
            <Button variant="outline" icon={<FileSignature size={16} />} onClick={() => setInvoiceModalOpen(true)}>إصدار فاتورة بيع</Button>
          )}
          <Button variant="outline" icon={<Printer size={16} />} onClick={() => window.open(`/orders/${id}/invoice`, '_blank')}>طباعة الفاتورة</Button>
          {!isCancelled && !isDelivered && (
            <Button variant="outline" icon={<PenTool size={16} />} onClick={() => navigate(`/orders/${id}/edit`)}>تعديل الطلب</Button>
          )}
          {!isCancelled && (
            <Button variant="outline" icon={<Settings size={16} />} onClick={() => { setStatusModalOpen(true); setSelectedNewStatus(status); }}>تعديل الحالة</Button>
          )}
          {/* ── Deliver Button with smart disable ── */}
          {!isCancelled && !isDelivered && (
            <div style={{ position: 'relative' }}>
              <Button
                variant="primary"
                icon={<CheckCircle size={16} />}
                onClick={() => setDeliverModalOpen(true)}
                disabled={!canDeliver}
                style={canDeliver ? {} : { opacity: 0.5, cursor: 'not-allowed' }}
              >
                تسليم الطلب
              </Button>
              {!canDeliver && (
                <div style={{
                  position: 'absolute', top: '100%', left: '50%', transform: 'translateX(-50%)',
                  whiteSpace: 'nowrap', fontSize: '0.75rem', color: '#f59e0b',
                  pointerEvents: 'none', marginTop: '0.5rem', fontWeight: '500'
                }}>
                  {!isPaid ? '⚠ يتطلب دفع كامل' : '⚠ يتطلب خصم المواد'}
                </div>
              )}
            </div>
          )}
          {/* ── Cancel Button ── */}
          {canCancel && (
            <Button
              variant="outline"
              icon={<XCircle size={16} />}
              onClick={() => setCancelModalOpen(true)}
              style={{ color: 'var(--accent-red)', borderColor: 'var(--accent-red)' }}
            >
              إلغاء الطلب
            </Button>
          )}
        </div>
      </div>

      {/* ══════ Tabs ══════ */}
      <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid var(--border)', overflowX: 'auto', paddingBottom: '0.5rem', marginTop: !canDeliver ? '1rem' : '0' }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: '600', color: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--text-secondary)', borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent', whiteSpace: 'nowrap', fontFamily: 'inherit' }}
          >{tab.label}</button>
        ))}
      </div>

      {/* ══════ Content ══════ */}
      <Card style={{ minHeight: '400px' }}>
        {activeTab === 'info' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
            {/* ── التفاصيل الفنية ── */}
            <div>
              <h3 style={{ color: 'var(--accent-blue)', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>تفاصيل فنية</h3>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <li style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>نوع الطلب:</span><strong>{typeMap[order.order_type] || order.order_type}</strong></li>
                <li style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>الأولوية:</span><strong>{order.priority === 'urgent' ? 'عاجل' : order.priority === 'low' ? 'منخفض' : 'عادي'}</strong></li>
                <li style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>تاريخ الاستحقاق:</span><strong>{order.due_date || '—'}</strong></li>
                {order.notes && order.notes.replace(/\[(?:CELL|PROFIT|MAXAMP|DRAW):[^\]]+\]/g, '').trim() && (
                  <li style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>ملاحظات:</span>
                    <strong>{order.notes.replace(/\[(?:CELL|PROFIT|MAXAMP|DRAW):[^\]]+\]/g, '').trim()}</strong>
                  </li>
                )}
              </ul>

              {/* ── معلومات البطارية ── */}
              {seriesCount > 0 && (
                <>
                  <h3 style={{ color: 'var(--accent-blue)', marginTop: '1.5rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Battery size={18} /> تكوين البطارية
                  </h3>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: '0.75rem',
                  }}>
                    <div style={infoCardStyle}>
                      <div style={infoCardLabelStyle}>تكوين الباك</div>
                      <div style={infoCardValueStyle}>{packConfig}</div>
                    </div>
                    <div style={infoCardStyle}>
                      <div style={infoCardLabelStyle}>عدد الخلايا</div>
                      <div style={infoCardValueStyle}>{totalCells} خلية</div>
                    </div>
                    <div style={infoCardStyle}>
                      <div style={infoCardLabelStyle}>BMS المقترح (Continuous)</div>
                      <div style={{ ...infoCardValueStyle, color: 'var(--accent-purple, #a78bfa)', fontSize: targetDrawCurrent ? '0.9rem' : '1.1rem' }}>{bmsRecommendation}</div>
                    </div>
                    <div style={infoCardStyle}>
                      <div style={infoCardLabelStyle}>الفولت الاسمي</div>
                      <div style={{ ...infoCardValueStyle, color: 'var(--accent-orange)' }}>{nominalVoltage}V</div>
                    </div>
                    <div style={infoCardStyle}>
                      <div style={infoCardLabelStyle}>نطاق الفولت (Max / Min)</div>
                      <div style={{ ...infoCardValueStyle, color: 'var(--accent-orange)', fontSize: '1rem', lineHeight: '1.4' }}>
                        الماكس: <strong>{maxVoltage}V</strong> <br/>
                        الـقـطـع: <strong>{minVoltage}V</strong>
                      </div>
                    </div>
                    <div style={infoCardStyle}>
                      <div style={infoCardLabelStyle}>تيار السحب (A)</div>
                      <div style={{ ...infoCardValueStyle, color: 'var(--accent-red)', fontSize: '1rem', lineHeight: '1.4' }}>
                        قدرة الخلايا: <strong>{packMaxAmps ? `${packMaxAmps}A` : '—'}</strong> <br/>
                        سحب العميل: <strong>{targetDrawCurrent ? `${targetDrawCurrent}A` : '—'}</strong>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* ── المالية ── */}
            <div>
              <h3 style={{ color: 'var(--accent-green)', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>المالية</h3>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <li style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>تكلفة المواد:</span>
                  {actualMaterialCost > 0 ? (
                    <strong>{actualMaterialCost.toLocaleString()} ج</strong>
                  ) : (
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>0 ج (بانتظار الخصم)</span>
                  )}
                </li>
                <li style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>تكلفة العمالة:</span><strong>{laborCost.toLocaleString()} ج</strong></li>
                <li style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>إجمالي التكلفة:</span><strong>{totalCost.toLocaleString()} ج</strong></li>
                <li style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '0.5rem' }}><span style={{ color: 'var(--text-secondary)' }}>سعر البيع:</span><strong style={{ fontSize: '1.1rem' }}>{sellingPrice.toLocaleString()} ج</strong></li>
                <li style={{ display: 'flex', justifyContent: 'space-between' }}>
                  {actualMaterialCost > 0 ? (
                    <>
                      <span style={{ color: 'var(--text-secondary)' }}>الربح:</span>
                      <strong style={{ color: computedProfit > 0 ? 'var(--accent-green)' : computedProfit < 0 ? 'var(--accent-red)' : 'inherit' }}>{computedProfit.toLocaleString()} ج</strong>
                    </>
                  ) : hiddenExpectedProfit !== null ? (
                    <>
                      <span style={{ color: 'var(--text-secondary)' }}>الربح المتوقع مبدئياً:</span>
                      <div style={{ textAlign: 'left' }}>
                        <strong style={{ color: hiddenExpectedProfit > 0 ? 'var(--accent-green)' : hiddenExpectedProfit < 0 ? 'var(--accent-red)' : 'inherit' }}>
                          {hiddenExpectedProfit.toLocaleString()} ج
                        </strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>(غير شامل العمالة وباقي المواد)</div>
                      </div>
                    </>
                  ) : (
                    <>
                      <span style={{ color: 'var(--text-secondary)' }}>الربح:</span>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>(بانتظار خصم المواد)</span>
                    </>
                  )}
                </li>
              </ul>

              {/* ── حالة الدفع ── */}
              <h3 style={{ color: paymentInfo.color === 'green' ? 'var(--accent-green)' : paymentInfo.color === 'red' ? 'var(--accent-red)' : 'var(--accent-orange)', marginTop: '1.5rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <DollarSign size={18} /> حالة الدفع
              </h3>
              <div style={{
                padding: '1rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-secondary)',
                border: `1px solid ${paymentInfo.color === 'green' ? 'var(--accent-green)' : paymentInfo.color === 'red' ? 'var(--accent-red)' : 'var(--accent-orange)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <PaymentIcon size={20} />
                  <span style={{ fontWeight: '600' }}>{paymentInfo.label}</span>
                </div>
                <Badge color={paymentInfo.color} style={{ fontSize: '0.9rem' }}>{paymentStatus === 'paid' ? '✓' : paymentStatus === 'partial' ? '◐' : '✗'}</Badge>
              </div>

              {/* ── شروط التسليم ── */}
              <h3 style={{ color: 'var(--text-secondary)', marginTop: '1.5rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Package size={18} /> شروط التسليم
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-sm)', backgroundColor: isPaid ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)' }}>
                  {isPaid ? <ShieldCheck size={16} style={{ color: 'var(--accent-green)' }} /> : <ShieldX size={16} style={{ color: 'var(--accent-red)' }} />}
                  <span style={{ fontSize: '0.9rem' }}>الدفع مكتمل</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-sm)', backgroundColor: hasMaterialsConsumed ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)' }}>
                  {hasMaterialsConsumed ? <ShieldCheck size={16} style={{ color: 'var(--accent-green)' }} /> : <ShieldX size={16} style={{ color: 'var(--accent-red)' }} />}
                  <span style={{ fontSize: '0.9rem' }}>خصم المواد من المخزون</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'payments' && (
           <OrderPayments orderId={id} sellingPrice={sellingPrice} onPaymentAdded={loadOrder} />
        )}

        <div style={{ display: activeTab === 'bom' ? 'block' : 'none' }}>
           <OrderBOM orderId={id} order={order} canConsume={['in_progress', 'testing', 'completed', 'delivered'].includes(status)} onConsumed={loadOrder} />
        </div>
        
        {activeTab === 'logs' && (
          <div style={{ padding: '1.5rem' }}>
            <h4 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>سجل تغييرات حالة الطلب</h4>
            {order.status_history && order.status_history.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {order.status_history.map((log, i) => (
                  <div key={i} style={{ display: 'flex', gap: '1rem', padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', borderRight: '3px solid var(--accent-blue)', fontSize: '0.9rem' }}>
                    <div style={{ color: 'var(--text-secondary)', minWidth: '120px' }}>{log.changed_at ? new Date(log.changed_at).toLocaleString('ar-EG') : '—'}</div>
                    <div><strong>{log.from_status || '—'}</strong> → <strong style={{ color: 'var(--accent-green)' }}>{log.to_status}</strong></div>
                    {log.changed_by && <div style={{ color: 'var(--text-secondary)' }}>بواسطة: {log.changed_by}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا يوجد سجل حركات لهذا الطلب بعد.</div>
            )}
          </div>
        )}

        {activeTab === 'photos' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center', padding: '2rem' }}>
            <div style={{ width: '100%', maxWidth: '400px', border: '2px dashed var(--border)', borderRadius: 'var(--radius-lg)', padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <ImageIcon size={32} style={{ marginBottom: '1rem', opacity: 0.5 }} />
              <div>ميزة رفع الصور ستكون متاحة في التحديث القادم</div>
            </div>
          </div>
        )}

        {activeTab === 'notes' && (
          <div style={{ padding: '1.5rem' }}>
            <NotesEditor order={order} onSaved={loadOrder} />
          </div>
        )}
      </Card>

      {/* ══════ Status Modal — Enhanced with Guards ══════ */}
      <Modal isOpen={isStatusModalOpen} onClose={() => setStatusModalOpen(false)} title="تحديث حالة الطلب">
        <form onSubmit={handleStatusUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group">
            <label className="input-label">الحالة الجديدة</label>
            <select
              name="status"
              className="input-field"
              value={selectedNewStatus}
              onChange={(e) => setSelectedNewStatus(e.target.value)}
            >
              {status === 'pending_deposit' && (
                <option value="pending_deposit" disabled>بانتظار العربون (حالة مبدئية)</option>
              )}
              <option value="in_progress" disabled={paymentStatus === 'unpaid'}>
                قيد العمل {paymentStatus === 'unpaid' ? '(يتطلب تسجيل دفعة أولاً)' : ''}
              </option>
              <option value="testing" disabled={status === 'pending_deposit'}>قيد الفحص</option>
              <option value="completed" disabled={status === 'pending_deposit'}>مكتمل وجاهز للتسليم</option>
            </select>
          </div>

          {/* ── Guard Warnings ── */}
          {status === 'pending_deposit' && selectedNewStatus === 'pending_deposit' && (
            <div style={{
              display: 'flex', alignItems: 'flex-start', gap: '0.75rem',
              padding: '1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'rgba(234,179,8,0.1)',
              border: '1px solid var(--accent-orange)',
            }}>
              <AlertTriangle size={20} style={{ color: 'var(--accent-orange)', flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: '600', fontSize: '0.95rem', color: 'var(--accent-orange)', marginBottom: '0.25rem' }}>
                  تنبيه
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                  الطلب حالياً بانتظار العربون. الحالة ستتحول تلقائياً إلى "قيد العمل" بمجرد تسجيل دفعة (عربون).
                </div>
                <Button 
                  variant="outline" 
                  style={{ marginTop: '0.75rem', fontSize: '0.85rem' }} 
                  type="button" 
                  onClick={() => { setStatusModalOpen(false); setActiveTab('payments'); }}
                >
                  انتقل لتبويب الدفعات لتسجيل العربون
                </Button>
              </div>
            </div>
          )}

          {statusWarning && selectedNewStatus !== 'pending_deposit' && (
            <div style={{
              display: 'flex', alignItems: 'flex-start', gap: '0.75rem',
              padding: '1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: statusWarning.type === 'error' ? 'rgba(239,68,68,0.1)' : 'rgba(234,179,8,0.1)',
              border: `1px solid ${statusWarning.type === 'error' ? 'var(--accent-red)' : 'var(--accent-orange)'}`,
            }}>
              <AlertTriangle size={20} style={{ color: statusWarning.type === 'error' ? 'var(--accent-red)' : 'var(--accent-orange)', flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: '600', fontSize: '0.95rem', color: statusWarning.type === 'error' ? 'var(--accent-red)' : 'var(--accent-orange)', marginBottom: '0.25rem' }}>
                  {statusWarning.type === 'error' ? 'غير مسموح' : 'تنبيه'}
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{statusWarning.message}</div>
                {statusWarning.type === 'error' && statusWarning.message.includes('العربون') && (
                  <Button 
                    variant="outline" 
                    style={{ marginTop: '0.75rem', fontSize: '0.85rem' }} 
                    type="button" 
                    onClick={() => { setStatusModalOpen(false); setActiveTab('payments'); }}
                  >
                    انتقل لتبويب الدفعات لتسجيل العربون
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* ── Current state summary ── */}
          <div style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>الحالة الحالية:</span>
              {getStatusBadge(status)}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>حالة الدفع:</span>
              <Badge color={paymentInfo.color}>{paymentInfo.label}</Badge>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>سعر البيع:</span>
              <strong>{sellingPrice.toLocaleString()} ج</strong>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setStatusModalOpen(false)} type="button">إلغاء</Button>
            <Button
              variant="primary"
              type="submit"
              disabled={submitting || (statusWarning && statusWarning.type === 'error')}
            >
              {submitting ? 'جاري التحديث...' : 'تحديث الحالة'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ══════ Deliver Modal — Enhanced with Checklist ══════ */}
      <Modal isOpen={isDeliverModalOpen} onClose={() => setDeliverModalOpen(false)} title="تسليم الطلب وتقفيل الحساب">
        <form onSubmit={handleDeliver} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* ── Price summary ── */}
          <Card style={{ padding: '1rem', textAlign: 'center', backgroundColor: 'var(--bg-tertiary)' }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>سعر البيع</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{sellingPrice.toLocaleString()} ج</div>
          </Card>

          {/* ── Delivery Checklist ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.95rem', color: 'var(--text-secondary)' }}>شروط التسليم:</h4>
            
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)',
              backgroundColor: isPaid ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
              border: `1px solid ${isPaid ? 'var(--accent-green)' : 'var(--accent-red)'}`,
            }}>
              {isPaid ? <ShieldCheck size={18} style={{ color: 'var(--accent-green)' }} /> : <ShieldX size={18} style={{ color: 'var(--accent-red)' }} />}
              <span style={{ flex: 1, fontWeight: '500' }}>الدفع مكتمل</span>
              <Badge color={isPaid ? 'green' : 'red'}>{isPaid ? '✓ تم' : '✗ لم يتم'}</Badge>
            </div>

            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)',
              backgroundColor: hasMaterialsConsumed ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
              border: `1px solid ${hasMaterialsConsumed ? 'var(--accent-green)' : 'var(--accent-red)'}`,
            }}>
              {hasMaterialsConsumed ? <ShieldCheck size={18} style={{ color: 'var(--accent-green)' }} /> : <ShieldX size={18} style={{ color: 'var(--accent-red)' }} />}
              <span style={{ flex: 1, fontWeight: '500' }}>خصم المواد من المخزون</span>
              <Badge color={hasMaterialsConsumed ? 'green' : 'red'}>{hasMaterialsConsumed ? '✓ تم' : '✗ لم يتم'}</Badge>
            </div>
          </div>

          {!canDeliver && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'rgba(239,68,68,0.1)',
              border: '1px solid var(--accent-red)',
              color: 'var(--accent-red)',
              fontSize: '0.9rem',
            }}>
              <AlertTriangle size={16} />
              <span>يجب استيفاء جميع الشروط أعلاه قبل التسليم</span>
            </div>
          )}

          {canDeliver && (
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
              <input type="checkbox" required /> أقر بأني استلمت المبلغ وقمت بتسليم الطلب للعميل.
            </label>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setDeliverModalOpen(false)} type="button">إلغاء</Button>
            <Button
              variant="primary"
              type="submit"
              disabled={submitting || !canDeliver}
              style={canDeliver ? { backgroundColor: 'var(--accent-green)', borderColor: 'var(--accent-green)' } : { opacity: 0.5 }}
            >
              {submitting ? 'جاري...' : 'تم الاستلام والتسليم'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ══════ Cancel Modal — with materials warning ══════ */}
      <Modal isOpen={isCancelModalOpen} onClose={() => setCancelModalOpen(false)} title="إلغاء الطلب">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Warning header */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.75rem',
            padding: '1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'rgba(239,68,68,0.1)',
            border: '1px solid var(--accent-red)',
          }}>
            <AlertTriangle size={24} style={{ color: 'var(--accent-red)', flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: '600', color: 'var(--accent-red)', marginBottom: '0.25rem' }}>تحذير: إلغاء نهائي</div>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                سيتم إلغاء الطلب <strong>{order.serial_number}</strong> نهائياً. لن يُحتسب في الإنتاج أو الأرباح.
              </div>
            </div>
          </div>

          {/* Materials consumed warning */}
          {hasMaterialsConsumed && (
            <div style={{
              display: 'flex', alignItems: 'flex-start', gap: '0.75rem',
              padding: '1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'rgba(245,158,11,0.1)',
              border: '1px solid var(--accent-orange)',
            }}>
              <Package size={20} style={{ color: 'var(--accent-orange)', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: '600', color: 'var(--accent-orange)', marginBottom: '0.25rem' }}>
                  ⚠ تم خصم مواد من المخزون لهذا الطلب
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                  تكلفة المواد المخصومة: <strong>{actualMaterialCost.toLocaleString()} ج</strong>
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  الإلغاء <strong>لن يُرجع</strong> المواد للمخزون تلقائياً. يجب عمل عملية إرجاع مستقلة إذا لزم الأمر.
                </div>
              </div>
            </div>
          )}

          {/* Order summary */}
          <div style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>الحالة الحالية:</span>
              {getStatusBadge(status)}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>حالة الدفع:</span>
              <Badge color={paymentInfo.color}>{paymentInfo.label}</Badge>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>سعر البيع:</span>
              <strong>{sellingPrice.toLocaleString()} ج</strong>
            </div>
          </div>

          {/* Confirmation checkbox */}
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
            <input type="checkbox" id="cancel-confirm-check" onChange={(e) => {
              document.getElementById('cancel-confirm-btn').disabled = !e.target.checked;
            }} />
            أؤكد رغبتي في إلغاء هذا الطلب نهائياً
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <Button variant="outline" onClick={() => setCancelModalOpen(false)}>تراجع</Button>
            <Button
              id="cancel-confirm-btn"
              variant="primary"
              disabled={true}
              onClick={handleCancelOrder}
              style={{ backgroundColor: 'var(--accent-red)', borderColor: 'var(--accent-red)' }}
            >
              {submitting ? 'جاري الإلغاء...' : 'تأكيد الإلغاء'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ══════ Issue Sale Invoice Modal ══════ */}
      <Modal isOpen={isInvoiceModalOpen} onClose={() => setInvoiceModalOpen(false)} title="إصدار فاتورة بيع">
        <form onSubmit={handleCreateInvoice} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group">
            <label className="input-label">قيمة الفاتورة (ج.م)</label>
            <input name="total_amount" type="number" step="0.01" min="0.01" defaultValue={parseFloat(order?.selling_price || 0) + parseFloat(order?.delivery_cost || 0)} required className="input-field" />
          </div>
          <div className="input-group">
            <label className="input-label">نوع الفاتورة</label>
            <select name="payment_type" defaultValue="cash" className="input-field">
              <option value="cash">كاش</option>
              <option value="credit">آجل</option>
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">تاريخ الفاتورة</label>
            <input name="invoice_date" type="date" defaultValue={new Date().toISOString().split('T')[0]} required className="input-field" />
          </div>
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>دفعة أولية (اختياري)</div>
            <div className="input-group">
              <label className="input-label">المبلغ المدفوع عند الإصدار (ج.م)</label>
              <input name="amount_paid_initially" type="number" step="0.01" min="0" defaultValue="0" className="input-field" />
            </div>
            <div className="input-group" style={{ marginTop: '0.75rem' }}>
              <label className="input-label">طريقة الدفع</label>
              <select name="initial_payment_method" defaultValue="cash" className="input-field">
                <option value="cash">كاش</option>
                <option value="vodafone_cash">فودافون كاش</option>
                <option value="instapay">إنستاباي</option>
                <option value="bank_transfer">تحويل بنكي</option>
              </select>
            </div>
          </div>
          <div className="input-group">
            <label className="input-label">ملاحظات</label>
            <textarea name="notes" rows={2} className="input-field" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <Button variant="outline" type="button" onClick={() => setInvoiceModalOpen(false)}>إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري الإصدار...' : 'إصدار الفاتورة'}</Button>
          </div>
        </form>
      </Modal>

    </div>
  );
};

// ── Shared styles for info cards ──
const infoCardStyle = {
  padding: '0.75rem',
  backgroundColor: 'var(--bg-secondary)',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  textAlign: 'center',
};
const infoCardLabelStyle = {
  fontSize: '0.75rem',
  color: 'var(--text-secondary)',
  marginBottom: '0.25rem',
};
const infoCardValueStyle = {
  fontSize: '1.05rem',
  fontWeight: '700',
  color: 'var(--accent-blue)',
};
