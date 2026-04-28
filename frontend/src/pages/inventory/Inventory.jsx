import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Table } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import { Plus, AlertTriangle, Battery, Wrench, ArrowDownUp, Trash, Settings, Loader, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { inventoryApi, suppliersApi } from '../../api';
import { buildDisplayName } from '../../utils/buildDisplayName';

export const Inventory = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('materials');
  const [loading, setLoading] = useState(true);

  // Data from API
  const [materialsData, setMaterialsData] = useState([]);
  const [transactionsData, setTransactionsData] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [chemistries, setChemistries] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [selectedMaterialCategory, setSelectedMaterialCategory] = useState('all');

  // Modals
  const [isAddItemModalOpen, setAddItemModalOpen] = useState(false);
  const [selectedAddCategory, setSelectedAddCategory] = useState('');
  const [isReceiveStockModalOpen, setReceiveStockModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState(['كاش', 'فودافون كاش', 'إنستاباي', 'تحويل بنكي']);

  // Cost Detail (Purchase Ledger + FIFO Batches)
  const [costDetailItem, setCostDetailItem] = useState(null);
  const [costDetailData, setCostDetailData] = useState([]);
  const [costDetailBatches, setCostDetailBatches] = useState([]);
  const [costDetailLoading, setCostDetailLoading] = useState(false);
  const [costDetailTab, setCostDetailTab] = useState('purchases'); // 'purchases' | 'batches'

  const openCostDetail = async (item, itemType) => {
    setCostDetailItem({ ...item, _itemType: itemType });
    setCostDetailLoading(true);
    setCostDetailData([]);
    setCostDetailBatches([]);
    setCostDetailTab('purchases');
    try {
      const [txns, batches] = await Promise.all([
        inventoryApi.getItemPurchases(itemType, item.id).catch(() => []),
        inventoryApi.getItemBatches(itemType, item.id, false).catch(() => []),
      ]);
      setCostDetailData(txns || []);
      setCostDetailBatches(batches || []);
    } catch { setCostDetailData([]); setCostDetailBatches([]); }
    finally { setCostDetailLoading(false); }
  };

  // Receive Stock
  const [receiveSearch, setReceiveSearch] = useState('');
  const [isReceiveDropdownOpen, setReceiveDropdownOpen] = useState(false);
  const [selectedReceiveItem, setSelectedReceiveItem] = useState(null);
  const [purchaseQty, setPurchaseQty] = useState('');
  const [purchaseUnit, setPurchaseUnit] = useState('');
  const [convFactor, setConvFactor] = useState('');

  // ── Unit Conversion Logic (generic) ──
  const getConversionInfo = (item) => {
    if (!item || item._type === 'cell') return null;
    const a = item.attributes_data || {};
    const pu = a.purchase_unit;
    if (!pu) return null;
    
    // Get available purchase units from the attribute
    const stockUnit = item.unit_label || 'وحدة';
    const purchaseUnits = [];
    
    // Always allow stock unit
    if (!purchaseUnits.includes(stockUnit)) purchaseUnits.push(stockUnit);
    
    // Add purchase units from attribute
    if (pu === 'kg') purchaseUnits.push('kg');
    if (pu === 'meter' && !purchaseUnits.includes('متر')) purchaseUnits.push('متر');
    if (pu === 'pack' || pu === 'باكيت') purchaseUnits.push('باكيت');
    if (pu === 'piece' || pu === 'قطعة') { /* already in stockUnit */ }
    
    // Default conversion factor from product attributes
    const defaultFactor = a.conversion_factor || 1;
    
    return { stockUnit, purchaseUnits, defaultFactor };
  };

  const convInfo = getConversionInfo(selectedReceiveItem);
  const factor = parseFloat(convFactor) || 1;
  const needsConversion = convInfo && purchaseUnit && purchaseUnit !== convInfo.stockUnit;
  const convertedQty = needsConversion
    ? Math.round(parseFloat(purchaseQty || 0) * factor)
    : parseFloat(purchaseQty) || 0;

  const loadData = async () => {
    setLoading(true);
    try {
      const [mats, txns, cats, uns, chems, settings, sups] = await Promise.all([
        inventoryApi.getMaterials().catch(() => []),
        inventoryApi.getTransactions().catch(() => []),
        inventoryApi.getCategories().catch(() => []),
        inventoryApi.getUnits().catch(() => []),
        inventoryApi.getChemistry().catch(() => []),
        import('../../api').then(m => m.settingsApi.getAppSettings()).catch(() => []),
        suppliersApi.list().catch(() => [])
      ]);
      setMaterialsData(mats || []);
      setTransactionsData(txns || []);
      setCategories(cats || []);
      setUnits(uns || []);
      setChemistries(chems || []);
      setSuppliers(sups || []);
      const pmSetting = (settings || []).find(s => s.key === 'payment_methods');
      if (pmSetting && pmSetting.value) {
         try { setPaymentMethods(JSON.parse(pmSetting.value)); } catch(e){}
      }
    } catch { /* fallback */ }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  /* --- Smart Display Name Builder (shared utility) --- */
  const getDisplayName = (r) => buildDisplayName(r, categories);

  const allItems = [
    ...materialsData.map(m => ({ ...m, _type: 'material', _label: getDisplayName(m) }))
  ];
  const q = receiveSearch.trim().toLowerCase();
  const filteredReceiveItems = q
    ? allItems.filter(item => item._label.toLowerCase().includes(q))
    : allItems;

  const tabs = [
    { id: 'materials', label: 'المواد الخام', icon: <Wrench size={18} /> },
    { id: 'transactions', label: 'حركات المخزون', icon: <ArrowDownUp size={18} /> },
  ];

  /* --- Materials Tab --- */
  const materialColumns = [
    { header: 'الصنف', render: (r) => {
      const catObj = categories.find(c => c.id === r.category_id);
      return (
        <div>
          <strong style={{ display: 'block', marginBottom: '0.15rem' }}>{getDisplayName(r)}</strong>
          {catObj && <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{catObj.name}</span>}
        </div>
      );
    }},
    { header: 'الوحدة', render: (r) => r.unit_label || '—' },
    { header: 'سعر الوحدة', render: (r) => (
      <span onClick={() => openCostDetail(r, 'material')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--accent-blue)' }} title="عرض سجل المشتريات">
        {r.unit_cost || 0} ج
        <FileText size={14} />
      </span>
    )},
    { header: 'الكمية', render: (r) => (
      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <strong style={{ color: r.stock_qty < r.min_stock_level ? 'var(--accent-red)' : 'var(--text-primary)' }}>{r.stock_qty}</strong>
        {r.stock_qty < r.min_stock_level && <AlertTriangle size={14} style={{ color: 'var(--accent-red)' }} />}
      </span>
    )},
    { header: 'الحد الأدنى', accessor: 'min_stock_level' },
    { header: 'إجمالي الأصول', render: (r) => <span style={{ color: 'var(--accent-green)', fontWeight: 'bold' }}>{((r.unit_cost || 0) * r.stock_qty).toLocaleString()} ج</span> },
    { header: 'إجراءات', render: (r) => <Button variant="outline" style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }} onClick={() => setEditingItem({...r, itemType: 'material'})}>تعديل</Button> },
  ];

  /* --- Transactions Tab --- */
  const txnColumns = [
    { header: 'التاريخ', render: (r) => r.created_at ? new Date(r.created_at).toLocaleDateString('ar-EG') : '—' },
    { header: 'النوع', render: (r) => {
      const map = { stock_in: { label: 'دخول', color: 'green' }, stock_out: { label: 'خروج', color: 'red' }, adjustment: { label: 'تعديل', color: 'amber' } };
      const m = map[r.txn_type] || { label: r.txn_type, color: 'gray' };
      return <Badge color={m.color}>{m.label}</Badge>;
    }},
    { header: 'الكمية', render: (r) => <span style={{ color: Number(r.quantity) > 0 ? 'var(--accent-green)' : 'var(--accent-red)', fontWeight: '600' }}>{Number(r.quantity) > 0 ? `+${r.quantity}` : r.quantity}</span> },
    { header: 'المرجع', render: (r) => <span style={{ color: 'var(--text-secondary)' }}>{r.ref_type || '—'}</span> },
    { header: 'ملاحظات', render: (r) => <span style={{ color: 'var(--text-secondary)' }}>{r.notes || '—'}</span> },
  ];

  const handleReceiveStock = async (e) => {
    e.preventDefault();
    if (!selectedReceiveItem) return;
    const fd = new FormData(e.target);
    setSubmitting(true);

    // Use converted quantity (stock units), not raw purchase qty
    const finalQty = convertedQty || parseFloat(fd.get('qty'));
    if (!finalQty || finalQty <= 0) {
      customAlert('الكمية المحولة يجب أن تكون أكبر من صفر');
      setSubmitting(false);
      return;
    }

    try {
      await inventoryApi.createTransaction({
        cell_model_id: selectedReceiveItem._type === 'cell' ? selectedReceiveItem.id : undefined,
        material_id: selectedReceiveItem._type === 'material' ? selectedReceiveItem.id : undefined,
        txn_type: fd.get('txn_type'),
        quantity: finalQty,
        unit_cost: parseFloat(fd.get('unit_cost')),
        payment_method: fd.get('payment_method') || undefined,
        paid_amount: parseFloat(fd.get('paid_amount')) || 0,
        supplier_id: fd.get('supplier_id') ? parseInt(fd.get('supplier_id')) : undefined,
        ref_type: fd.get('txn_type') === 'purchase' ? 'purchase' : 'adjustment',
        notes: fd.get('supplier_ref'),
      });
      setReceiveStockModalOpen(false);
      setSelectedReceiveItem(null);
      setPurchaseQty('');
      setPurchaseUnit('');
      loadData();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const handleEditItem = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      if (editingItem.itemType === 'cell') {
        await inventoryApi.updateCell(editingItem.id, {
          name: fd.get('name'),
          min_stock_level: parseInt(fd.get('min_stock')),
          cost_retail: parseFloat(fd.get('cost')),
        });
      } else {
        await inventoryApi.updateMaterial(editingItem.id, {
          name: fd.get('name'),
          min_stock_level: parseInt(fd.get('min_stock')),
          unit_cost: parseFloat(fd.get('cost')),
        });
      }
      setEditingItem(null);
      loadData();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    const cat = categories.find(c => c.name === selectedAddCategory);
    if (!cat) return customAlert('الرجاء اختيار تصنيف');
    
    const fd = new FormData(e.target);
    const attributes_data = {};
    if (cat.attributes && cat.attributes.length > 0) {
      cat.attributes.forEach((attr, idx) => {
        const val = fd.get(`attr_${idx}`);
        if (val !== null && val !== '') {
          if (attr.type === 'number') attributes_data[attr.label] = parseFloat(val);
          else if (attr.type === 'boolean') attributes_data[attr.label] = val === 'true';
          else attributes_data[attr.label] = val;
        }
      });
    }

    setSubmitting(true);
    try {
      await inventoryApi.createMaterial({
        category_id: cat.id,
        name: fd.get('name'),
        unit_id: parseInt(fd.get('unit_id')) || undefined,
        attributes_data
      });
      setAddItemModalOpen(false);
      setSelectedAddCategory('');
      loadData();
    } catch (err) {
      customAlert(err.message || 'حدث خطأ أثناء الإضافة');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMaterial = async (data) => {
    setSubmitting(true);
    try {
      await inventoryApi.createMaterial(data);
      customAlert('تم حفظ الصنف بنجاح ✅');
      setAddItemModalOpen(false);
      loadData();
    } catch (err) {
      customAlert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>إدارة المخزون</h1>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Button variant="outline" icon={<Settings size={18} />} onClick={() => navigate('/inventory/settings')} style={{ color: 'var(--accent-purple)', borderColor: 'var(--accent-purple)' }}>إدارة المخزون</Button>
          <Button variant="outline" icon={<Plus size={18} />} onClick={() => setAddItemModalOpen(true)}>إضافة صنف جديد</Button>
          <Button variant="primary" icon={<Plus size={18} />} onClick={() => setReceiveStockModalOpen(true)}>إذن استلام بضاعة (وارد)</Button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            style={{ background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit', color: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--text-secondary)', borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent', whiteSpace: 'nowrap', fontSize: '0.95rem' }}
          >{tab.icon}{tab.label}</button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'materials' && (() => {
        const filteredMaterials = selectedMaterialCategory === 'all' ? materialsData : materialsData.filter(m => m.category_id === selectedMaterialCategory);

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            
            {/* Category Filter Pills (Sleek UI) */}
            <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
              <button
                onClick={() => setSelectedMaterialCategory('all')}
                style={{
                  padding: '0.4rem 1.25rem',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid ' + (selectedMaterialCategory === 'all' ? 'var(--accent-blue)' : 'var(--border)'),
                  backgroundColor: selectedMaterialCategory === 'all' ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
                  color: selectedMaterialCategory === 'all' ? 'var(--accent-blue)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontWeight: selectedMaterialCategory === 'all' ? 'bold' : '500',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  fontSize: '0.9rem'
                }}
              >الكل</button>
              
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedMaterialCategory(cat.id)}
                  style={{
                    padding: '0.4rem 1.25rem',
                    borderRadius: 'var(--radius-full)',
                    border: '1px solid ' + (selectedMaterialCategory === cat.id ? 'var(--accent-blue)' : 'var(--border)'),
                    backgroundColor: selectedMaterialCategory === cat.id ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
                    color: selectedMaterialCategory === cat.id ? 'var(--accent-blue)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    fontWeight: selectedMaterialCategory === cat.id ? 'bold' : '500',
                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                    fontSize: '0.9rem'
                  }}
                >{cat.name}</button>
              ))}
            </div>

            <Card style={{ padding: 0, overflow: 'hidden', borderTop: 'none', borderTopLeftRadius: '0', borderTopRightRadius: '0' }}>
              {filteredMaterials.length > 0 ? (
                <Table columns={materialColumns} data={filteredMaterials} />
              ) : (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  لا توجد أصناف تحت هذا التصنيف في الوقت الحالي
                </div>
              )}
            </Card>
          </div>
        );
      })()}

      {activeTab === 'transactions' && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {transactionsData.length > 0 ? <Table columns={txnColumns} data={transactionsData} /> : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد حركات مخزون</div>}
        </Card>
      )}

      {/* Add Item Modal */}
      <Modal isOpen={isAddItemModalOpen} onClose={() => setAddItemModalOpen(false)} title="إضافة صنف جديد للمخزون (تعريف)" maxWidth="650px">
        <form onSubmit={handleAddItem} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ padding: '0.75rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--accent-blue)', fontWeight: 'bold' }}>SKU (الباركود):</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>سيتم إنشاء رقم كودي تعريفي فريد تلقائياً عند حفظ الصنف.</span>
          </div>
          <div className="input-group">
            <label className="input-label">التصنيف أو نوع الصنف</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <select className="input-field" required style={{ flex: 1 }} value={selectedAddCategory} onChange={(e) => setSelectedAddCategory(e.target.value)}>
                <option value="" disabled>-- اختر التصنيف --</option>
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
              <Button variant="outline" type="button" onClick={() => { setAddItemModalOpen(false); navigate('/inventory/settings'); }} style={{ whiteSpace: 'nowrap', padding: '0 0.75rem', fontSize: '0.85rem' }}>إدارة التصنيفات</Button>
            </div>
          </div>
          {selectedAddCategory && (() => {
            const cat = categories.find(c => c.name === selectedAddCategory);
            const attrs = cat?.attributes || [];
            const labelMap = {
              'conversion_factor': 'فاكتور التحويل (1 وحدة شراء = كم وحدة مخزون؟)',
              'purchase_unit': 'وحدة الشراء',
              'weight_per_meter_g': 'الوزن لكل متر (جرام)',
              'pieces_per_pack': 'عدد القطع في الباكيت',
              'cells_per_bracket': 'عدد الخلايا في الحامل',
              'has_bluetooth': 'بلوتوث؟',
              'chemistry': 'Chemistry',
              'capacity_mah': 'Capacity (mAh)',
              'max_continuous_discharge_c': 'Max Continuous Discharge (C)',
              'max_pulse_discharge_c': 'Max Pulse Discharge (C)',
            };
            return attrs.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', padding: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
                {attrs.map((attr, idx) => (
                  <div key={idx} className="input-group">
                    <label className="input-label" style={{ fontSize: '0.8rem' }}>{labelMap[attr.label] || attr.label}</label>
                    {attr.type === 'select' && attr.options ? (
                      <select name={`attr_${idx}`} className="input-field" defaultValue="">
                        <option value="" disabled>-- اختر --</option>
                        {attr.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                    ) : attr.type === 'boolean' ? (
                      <select name={`attr_${idx}`} className="input-field" defaultValue="false">
                        <option value="false">لا</option>
                        <option value="true">نعم</option>
                      </select>
                    ) : (
                      <input name={`attr_${idx}`} type={attr.type === 'number' ? 'number' : 'text'} step="any" className="input-field" placeholder={`أدخل ${labelMap[attr.label] || attr.label}`} />
                    )}
                  </div>
                ))}
              </div>
            ) : null;
          })()}
          <div className="input-group">
            <label className="input-label">اسم الصنف بالكامل</label>
            <input name="name" type="text" className="input-field" placeholder="مثال: Samsung 30Q" required />
          </div>
          <div className="input-group">
            <label className="input-label">الوحدة</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <select name="unit_id" className="input-field" required style={{ flex: 1 }} defaultValue="">
                <option value="" disabled>-- اختر الوحدة --</option>
                {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
              <Button variant="outline" type="button" onClick={() => { setAddItemModalOpen(false); navigate('/inventory/settings'); }} style={{ whiteSpace: 'nowrap', padding: '0 0.75rem', fontSize: '0.85rem' }}>إدارة الوحدات</Button>
            </div>
          </div>
          <div className="input-group">
            <label className="input-label">تنبيه عند قلّة المخزون (الحد الأدنى)</label>
            <input name="min_stock_level" type="number" className="input-field" placeholder="مثال: 50" required />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setAddItemModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري التسجيل...' : 'حفظ وإضافة للمخزون'}</Button>
          </div>
        </form>
      </Modal>

      {/* Receive Stock Modal (Enhanced with ERP Double Entry) */}
      <Modal isOpen={isReceiveStockModalOpen} onClose={() => setReceiveStockModalOpen(false)} title="إذن استلام بضاعة (المشتريات والتسويات)" maxWidth="750px">
        <form onSubmit={handleReceiveStock} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          <div style={{ padding: '0.75rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--accent-blue)', fontWeight: 'bold' }}>ملاحظة التكلفة:</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>النظام سيقوم بتحديث سعر التكلفة لجميع الأصناف المشابهة إلى (أحدث سعر شراء) تلقائياً.</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label">نوع الحركة (التأثير المالي)</label>
              <select name="txn_type" className="input-field" required defaultValue="purchase" onChange={(e) => {
                 const isPurchase = e.target.value === 'purchase';
                 document.getElementById('finance_section').style.display = isPurchase ? 'grid' : 'none';
              }}>
                <option value="purchase">مشتريات جديدة (خصم كاش / مديونية مورد)</option>
                <option value="adjustment">تسوية جردية / رصيد افتتاحي (بدون تأثير على الخزينة)</option>
              </select>
            </div>
            
            <div className="input-group" style={{ position: 'relative' }}>
              <label className="input-label">اختر الصنف المستلم</label>
              {!selectedReceiveItem ? (
                <>
                  <input type="text" className="input-field" style={{ width: '100%' }} placeholder="ابحث باسم الصنف للفلترة..." value={receiveSearch} onChange={(e) => { setReceiveSearch(e.target.value); setReceiveDropdownOpen(true); }} onFocus={() => setReceiveDropdownOpen(true)} onBlur={() => setTimeout(() => setReceiveDropdownOpen(false), 200)} required />
                  {isReceiveDropdownOpen && filteredReceiveItems.length > 0 && (
                    <div style={{ position: 'absolute', top: '100%', right: 0, left: 0, backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', marginTop: '0.25rem', zIndex: 20, maxHeight: '200px', overflowY: 'auto', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)' }}>
                      {filteredReceiveItems.map((item, idx) => (
                        <div key={`${item.id}-${idx}`} onMouseDown={(e) => { 
                          e.preventDefault(); 
                          setSelectedReceiveItem(item); 
                          setReceiveSearch(''); 
                          setReceiveDropdownOpen(false);
                          // Set default conversion factor from item attributes
                          const cf = item.attributes_data?.conversion_factor;
                          setConvFactor(cf ? String(cf) : '1');
                          setPurchaseQty('');
                          setPurchaseUnit('');
                        }}
                          style={{ padding: '0.75rem 1rem', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}
                          onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                          onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        ><strong>{item._label}</strong></div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--accent-green)' }}>
                  <strong>{selectedReceiveItem._label}</strong>
                  <Button variant="outline" type="button" onClick={() => setSelectedReceiveItem(null)} style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}>تغيير</Button>
                </div>
              )}
            </div>
          </div>

          {/* ── Quantity with Unit Conversion ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label">الكمية المشتراة</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input name="qty" type="number" step="0.01" className="input-field" placeholder="مثال: 2" required style={{ flex: 1 }}
                  value={purchaseQty} onChange={e => setPurchaseQty(e.target.value)} />
                {convInfo ? (
                  <select className="input-field" style={{ width: '120px' }} value={purchaseUnit}
                    onChange={e => setPurchaseUnit(e.target.value)} required>
                    <option value="" disabled>الوحدة</option>
                    {convInfo.purchaseUnits.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', padding: '0 0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                    {selectedReceiveItem?.unit_label || 'وحدة'}
                  </span>
                )}
              </div>
            </div>
            <div className="input-group"><label className="input-label">تكلفة الوحدة (لأحدث شراء)</label><input name="unit_cost" type="number" step="0.01" className="input-field" placeholder="مثال: 450" required /></div>
          </div>

          {/* ── Conversion Factor (editable) ── */}
          {needsConversion && (
            <div style={{ padding: '1rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>فاكتور التحويل: 1 {purchaseUnit} =</label>
                <input type="number" step="any" className="input-field" style={{ width: '100px', textAlign: 'center', fontWeight: 'bold', fontSize: '1rem' }}
                  value={convFactor} onChange={e => setConvFactor(e.target.value)} />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{convInfo.stockUnit}</span>
              </div>
              {purchaseQty && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.5rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{purchaseQty} {purchaseUnit}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>→</span>
                  <strong style={{ fontSize: '1.15rem', color: 'var(--accent-green)' }}>{convertedQty} {convInfo.stockUnit}</strong>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>(سيُضاف للمخزون)</span>
                </div>
              )}
            </div>
          )}

          <div id="finance_section" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', padding: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
            <div className="input-group">
               <label className="input-label">المورد (اختياري لو كاش)</label>
               <select name="supplier_id" className="input-field" defaultValue="">
                  <option value="">-- كاش / بدون مورد --</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name} {s.company && `(${s.company})`}</option>)}
               </select>
            </div>
            <div className="input-group">
               <label className="input-label">طريقة الدفع</label>
               <select name="payment_method" className="input-field" defaultValue="كاش">
                  {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
               </select>
            </div>
            <div className="input-group">
               <label className="input-label">المبلغ المدفوع (لسحب الخزينة)</label>
               <input name="paid_amount" type="number" className="input-field" placeholder="كامل المبلغ أو جزء منه" />
            </div>
          </div>

          <div className="input-group"><label className="input-label">التفاصيل / المرجع (من المورد)</label><input name="supplier_ref" type="text" className="input-field" placeholder="مثال: فاتورة 105 - المورد محمد" /></div>
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setReceiveStockModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري التسجيل...' : 'تسجيل الإذن مالياً ومخزنياً'}</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Item Modal */}
      <Modal isOpen={!!editingItem} onClose={() => setEditingItem(null)} title={`تعديل صنف: ${editingItem?.name}`} maxWidth="650px">
        {editingItem && (
          <form onSubmit={handleEditItem} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="input-group"><label className="input-label">تعديل الاسم</label><input name="name" type="text" className="input-field" defaultValue={editingItem.name} required /></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div className="input-group"><label className="input-label">الحد الأدنى للتنبيه</label><input name="min_stock" type="number" className="input-field" defaultValue={editingItem.min_stock_level} required /></div>
              <div className="input-group"><label className="input-label">تكلفة الوحدة المحدثة</label><input name="cost" type="number" className="input-field" defaultValue={editingItem.cost_retail || editingItem.unit_cost || 0} required /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <Button variant="outline" onClick={() => setEditingItem(null)} type="button">إلغاء</Button>
              <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري الحفظ...' : 'حفظ التعديلات'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Purchase Ledger + FIFO Batches Modal */}
      <Modal isOpen={!!costDetailItem} onClose={() => setCostDetailItem(null)} title={`📦 سجل التكاليف: ${costDetailItem?.name || ''}`} maxWidth="750px">
        {costDetailLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}><Loader size={28} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>
        ) : (() => {
          const totalQty = costDetailData.reduce((s, t) => s + Number(t.quantity || 0), 0);
          const totalCost = costDetailData.reduce((s, t) => s + Number(t.total_cost || 0), 0);
          const avgPrice = totalQty > 0 ? (totalCost / totalQty) : 0;
          const lastPrice = costDetailData.length > 0 ? Number(costDetailData[0].unit_cost || 0) : 0;
          const activeBatches = costDetailBatches.filter(b => Number(b.remaining_qty) > 0);
          const tabBtnStyle = (t) => ({ background: 'none', border: 'none', padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: '600', fontFamily: 'inherit', fontSize: '0.9rem', color: costDetailTab === t ? 'var(--accent-blue)' : 'var(--text-secondary)', borderBottom: costDetailTab === t ? '2px solid var(--accent-blue)' : '2px solid transparent' });
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Tabs */}
              <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0' }}>
                <button onClick={() => setCostDetailTab('purchases')} style={tabBtnStyle('purchases')}>سجل المشتريات ({costDetailData.length})</button>
                <button onClick={() => setCostDetailTab('batches')} style={tabBtnStyle('batches')}>الدفعات المتبقية FIFO ({activeBatches.length})</button>
              </div>

              {/* Purchases Tab */}
              {costDetailTab === 'purchases' && (
                costDetailData.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>لا توجد عمليات شراء مسجلة لهذا الصنف بعد.</div>
                ) : (
                  <>
                    <div style={{ overflowX: 'auto', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: 'var(--bg-tertiary)', textAlign: 'right' }}>
                            <th style={{ padding: '0.75rem 1rem', fontWeight: '600', borderBottom: '1px solid var(--border)' }}>التاريخ</th>
                            <th style={{ padding: '0.75rem 1rem', fontWeight: '600', borderBottom: '1px solid var(--border)' }}>الكمية</th>
                            <th style={{ padding: '0.75rem 1rem', fontWeight: '600', borderBottom: '1px solid var(--border)' }}>سعر الوحدة</th>
                            <th style={{ padding: '0.75rem 1rem', fontWeight: '600', borderBottom: '1px solid var(--border)' }}>الإجمالي</th>
                          </tr>
                        </thead>
                        <tbody>
                          {costDetailData.map((t, i) => (
                            <tr key={t.id || i} style={{ borderBottom: '1px solid var(--border)' }}>
                              <td style={{ padding: '0.65rem 1rem', color: 'var(--text-secondary)' }}>{t.created_at ? new Date(t.created_at).toLocaleDateString('ar-EG') : '—'}</td>
                              <td style={{ padding: '0.65rem 1rem', fontWeight: '600' }}>{Number(t.quantity).toLocaleString()}</td>
                              <td style={{ padding: '0.65rem 1rem' }}>{Number(t.unit_cost || 0).toLocaleString()} ج</td>
                              <td style={{ padding: '0.65rem 1rem', fontWeight: '600', color: 'var(--accent-green)' }}>{Number(t.total_cost || 0).toLocaleString()} ج</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ backgroundColor: 'rgba(59, 130, 246, 0.08)', fontWeight: 'bold' }}>
                            <td style={{ padding: '0.75rem 1rem' }}>الإجمالي</td>
                            <td style={{ padding: '0.75rem 1rem' }}>{totalQty.toLocaleString()}</td>
                            <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)', fontWeight: '500' }}>{avgPrice.toFixed(1)} ج (متوسط)</td>
                            <td style={{ padding: '0.75rem 1rem', color: 'var(--accent-green)' }}>{totalCost.toLocaleString()} ج</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* Summary Card */}
                    <div style={{ padding: '1rem', backgroundColor: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 'var(--radius-md)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>عدد الدفعات</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{costDetailData.length}</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>إجمالي الكمية</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{totalQty.toLocaleString()}</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>متوسط السعر</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-blue)' }}>{avgPrice.toFixed(1)} ج</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>آخر سعر شراء</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{lastPrice.toLocaleString()} ج</div>
                      </div>
                    </div>
                  </>
                )
              )}

              {/* FIFO Batches Tab */}
              {costDetailTab === 'batches' && (
                activeBatches.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>لا توجد دفعات نشطة متبقية (تم استهلاك كل الدفعات).</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', padding: '0.5rem', backgroundColor: 'rgba(59, 130, 246, 0.06)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                      ترتيب FIFO: الدفعة الأقدم (أعلى) تُستهلك أولاً عند السحب
                    </div>
                    {activeBatches.map((b, i) => {
                      const pct = Number(b.purchased_qty) > 0 ? (Number(b.remaining_qty) / Number(b.purchased_qty)) * 100 : 0;
                      const barColor = pct > 50 ? 'var(--accent-green)' : pct > 20 ? 'var(--accent-orange)' : 'var(--accent-red)';
                      return (
                        <div key={b.id} style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ backgroundColor: i === 0 ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-tertiary)', color: i === 0 ? 'var(--accent-blue)' : 'var(--text-secondary)', padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem', fontWeight: 'bold' }}>
                                {i === 0 ? '⬅ التالي للسحب' : `دفعة ${i + 1}`}
                              </span>
                              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{b.purchased_at ? new Date(b.purchased_at).toLocaleDateString('ar-EG') : ''}</span>
                            </div>
                            <span style={{ fontWeight: 'bold', color: barColor }}>{Number(b.unit_cost).toLocaleString()} ج / وحدة</span>
                          </div>
                          {/* Progress bar */}
                          <div style={{ height: '8px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '4px', overflow: 'hidden', marginBottom: '0.35rem' }}>
                            <div style={{ height: '100%', width: `${pct}%`, backgroundColor: barColor, borderRadius: '4px', transition: 'width 0.3s' }}></div>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            <span>متبقي: <strong style={{ color: 'var(--text-primary)' }}>{Number(b.remaining_qty).toLocaleString()}</strong> / {Number(b.purchased_qty).toLocaleString()}</span>
                            <span>القيمة: <strong style={{ color: 'var(--accent-green)' }}>{(Number(b.remaining_qty) * Number(b.unit_cost)).toLocaleString()} ج</strong></span>
                          </div>
                        </div>
                      );
                    })}
                    {/* Total remaining value */}
                    <div style={{ padding: '0.75rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 'bold' }}>
                      <span>إجمالي المخزون المتبقي (FIFO)</span>
                      <span style={{ color: 'var(--accent-green)', fontSize: '1.1rem' }}>
                        {activeBatches.reduce((s, b) => s + Number(b.remaining_qty), 0).toLocaleString()} وحدة = {activeBatches.reduce((s, b) => s + Number(b.remaining_qty) * Number(b.unit_cost), 0).toLocaleString()} ج
                      </span>
                    </div>
                  </div>
                )
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button variant="outline" onClick={() => setCostDetailItem(null)}>إغلاق</Button>
              </div>
            </div>
          );
        })()}
      </Modal>

    </div>
  );
};
