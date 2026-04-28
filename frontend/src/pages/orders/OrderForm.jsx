import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Search, UserPlus, X, Phone, Zap, Battery, Cpu, Hash } from 'lucide-react';
import { ordersApi, customersApi, settingsApi, inventoryApi } from '../../api';
import { customAlert } from '../../store/modalStore';

// ── Voltage per cell by chemistry ─────────────────
const CHEMISTRY_VOLTAGE = {
  NMC: 3.7,
  LiFePO4: 3.2,
  LTO: 2.4,
};

export const OrderForm = () => {
  const navigate = useNavigate();
  const [orderType, setOrderType] = useState('assembly');
  const [loading, setLoading] = useState(false);

  // ── Customer selection state ──
  const [existingCustomers, setExistingCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isDropdownOpen, setDropdownOpen] = useState(false);
  const [isNewCustomerMode, setNewCustomerMode] = useState(false);
  
  // New customer form state
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');

  // ── Pack configuration state (S×P) ──
  const [seriesCount, setSeriesCount] = useState('');
  const [parallelCount, setParallelCount] = useState('');
  const [chemistry, setChemistry] = useState('NMC');
  const [sellingPrice, setSellingPrice] = useState('');

  // Assigned Worker
  const [workers, setWorkers] = useState([]);
  const [assignedWorker, setAssignedWorker] = useState('1');

  // Smart Battery Config (Always On)
  const [targetVoltage, setTargetVoltage] = useState('');
  const [targetAh, setTargetAh] = useState('');
  const [targetDrawCurrent, setTargetDrawCurrent] = useState('');
  const [selectedCellId, setSelectedCellId] = useState('');
  const [cells, setCells] = useState([]);

  useEffect(() => {
    customersApi.list(0, 500).then(data => setExistingCustomers(data || [])).catch(() => {});
    settingsApi.getWorkers().then(data => setWorkers(data || [])).catch(() => {});
    
    // Load cells from materials (Cell category)
    Promise.all([
      inventoryApi.getCategories().catch(() => []),
      inventoryApi.getMaterials(true).catch(() => []),
    ]).then(([cats, mats]) => {
      const cellCat = (cats || []).find(c => c.name === 'Cell');
      const cellMats = cellCat ? (mats || []).filter(m => m.category_id === cellCat.id) : [];
      const mappedCells = cellMats.map(c => {
        const a = c.attributes_data || {};
        const chemCode = String(a.chemistry || '').toLowerCase().replace(/[\s_-]/g, '');
        let chem;
        if (chemCode.includes('lifepo')) chem = 'LiFePO4';
        else if (chemCode === 'lto') chem = 'LTO';
        else if (chemCode) chem = 'NMC';
        else chem = null; // unknown
        const capAh = a.capacity_mah ? (parseFloat(a.capacity_mah) / 1000) : 0;
        return {
          ...c,
          capacity_ah: capAh,
          chemistry: chem,
          cost_retail: c.unit_cost || 0,
          max_discharge_amps: a.max_continuous_discharge_c ? parseFloat(a.max_continuous_discharge_c) * (capAh || 2.5) : 0,
        };
      });
      setCells(mappedCells);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (targetVoltage) {
      const chemVol = CHEMISTRY_VOLTAGE[chemistry] || 3.7;
      const sCount = Math.ceil(parseFloat(targetVoltage) / chemVol);
      setSeriesCount(sCount || '');

      if (targetAh && selectedCellId && cells.length > 0) {
        const cell = cells.find(c => c.id === parseInt(selectedCellId));
        if (cell) {
          const cellAh = parseFloat(cell.capacity_ah) || 2.5;
          const pCount = Math.ceil(parseFloat(targetAh) / cellAh);
          setParallelCount(pCount || '');
        }
      } else if (targetAh) {
        setParallelCount('');
      }
    }
  }, [targetVoltage, targetAh, selectedCellId, cells, chemistry]);

  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return existingCustomers;
    const q = customerSearch.toLowerCase();
    return existingCustomers.filter(c =>
      c.name.toLowerCase().includes(q) || c.phone.includes(q)
    );
  }, [customerSearch, existingCustomers]);

  // ── Live calculations ──
  const s = parseInt(seriesCount) || 0;
  const p = parseInt(parallelCount) || 0;
  const totalCells = s > 0 && p > 0 ? s * p : '—';
  const packConfig = s > 0 ? `${s}S${p > 0 ? p + 'P' : ''}` : '—';
  const bmsRecommendation = useMemo(() => {
    if (!s) return '—';
    if (!targetDrawCurrent) return `${s}S BMS`;
    const draw = parseFloat(targetDrawCurrent) || 0;
    if (draw <= 0) return `${s}S BMS`;
    
    // Workshop rules: 1.3x for static loads, 1.5x for dynamic/motors
    const staticAmps = Math.ceil(draw * 1.3);
    const dynamicAmps = Math.ceil(draw * 1.5);
    
    return `${s}S BMS (ثابت: ${staticAmps}A | حركي: ${dynamicAmps}A)`;
  }, [s, targetDrawCurrent]);

  const nominalVoltage = s > 0 ? (s * (CHEMISTRY_VOLTAGE[chemistry] || 3.7)).toFixed(1) : '—';

  // ── Cost & Profit Estimation ──
  const selectedCellObj = cells.find(c => c.id === parseInt(selectedCellId));
  const cellCostRetail = selectedCellObj && selectedCellObj.cost_retail ? parseFloat(selectedCellObj.cost_retail) : 0;
  const estimatedCellsCost = totalCells !== '—' ? totalCells * cellCostRetail : 0;
  const expectedProfit = (parseFloat(sellingPrice) || 0) - estimatedCellsCost;

  const maxDischargeAmps = selectedCellObj ? parseFloat(selectedCellObj.max_discharge_amps || 0) : 0;
  const packMaxAmps = p > 0 && maxDischargeAmps > 0 ? p * maxDischargeAmps : '—';

  const handleSelectCustomer = (customer) => {
    setSelectedCustomer(customer);
    setCustomerSearch('');
    setDropdownOpen(false);
    setIsNewCustomerMode(false);
  };

  const handleClearCustomer = () => {
    setSelectedCustomer(null);
    setCustomerSearch('');
    setNewCustomerMode(false);
    setNewCustomerName('');
    setNewCustomerPhone('');
  };

  const setIsNewCustomerMode = (val) => {
    setNewCustomerMode(val);
    if (val) {
      setSelectedCustomer(null);
      setDropdownOpen(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let customerId = null;
      if (isNewCustomerMode) {
         if(!newCustomerName) throw new Error("يرجى إدخال اسم العميل");
         const newCust = await customersApi.create({
            name: newCustomerName,
            phone: newCustomerPhone,
            type: 'individual',
            tier: 'عادي'
         });
         customerId = newCust.id;
      } else if (selectedCustomer) {
         customerId = selectedCustomer.id;
      } else {
         throw new Error("يرجى اختيار العميل أو إضافة عميل جديد!");
      }

      const fd = new FormData(e.target);

      // Validate selling price
      const price = parseFloat(sellingPrice);
      if (!price || price <= 0) {
        throw new Error("يرجى إدخال سعر البيع");
      }

      // Validate S×P for assembly orders
      if (orderType === 'assembly') {
        if (!s || s < 1) throw new Error("يرجى تحديد عدد التوالي (S)");
        if (!p || p < 1) throw new Error("يرجى تحديد عدد التوازي (P)");
      }
      
      await ordersApi.create({
         customer_id: customerId,
         assigned_to: parseInt(assignedWorker) || 1,
         order_type: orderType,
         chemistry_used: chemistry,
         series_count: s || null,
         parallel_count: p || null,
         selling_price: price,
         priority: fd.get('priority') || 'normal',
         due_date: fd.get('due_date') || null,
         notes: (fd.get('notes') || '') 
                + (selectedCellId ? ` [CELL:${selectedCellId}]` : '') 
                + (expectedProfit ? ` [PROFIT:${expectedProfit}]` : '')
                + (packMaxAmps !== '—' ? ` [MAXAMP:${packMaxAmps}]` : '')
                + (targetDrawCurrent ? ` [DRAW:${targetDrawCurrent}]` : ''),
      });

      customAlert('تم إنشاء الطلب بنجاح والاستلام مسجل بالفواتير!');
      navigate('/orders');
    } catch (err) {
      customAlert(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ── Styles ──
  const calcCardStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '0.75rem 1rem',
    backgroundColor: 'var(--bg-secondary)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border)',
  };
  const calcValueStyle = {
    fontSize: '1.1rem',
    fontWeight: '700',
    color: 'var(--accent-blue)',
  };
  const calcLabelStyle = {
    fontSize: '0.8rem',
    color: 'var(--text-secondary)',
  };
  const calcIconStyle = {
    color: 'var(--accent-blue)',
    opacity: 0.7,
    flexShrink: 0,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '800px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>طلب جديد (استلام)</h1>
      
      <Card>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* ══════ نوع الطلب ══════ */}
          <div className="input-group">
            <label className="input-label">نوع الطلب</label>
            <select className="input-field" value={orderType} onChange={(e) => setOrderType(e.target.value)}>
              <option value="assembly">تجميع جديد</option>
              <option value="repair">صيانة وإصلاح</option>
              <option value="custom">مشروع خاص</option>
            </select>
          </div>

          {/* ══════ اختيار العميل ══════ */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '1.25rem', backgroundColor: 'var(--bg-tertiary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <label style={{ fontWeight: '600', fontSize: '0.95rem' }}>بيانات العميل</label>
              {!isNewCustomerMode && !selectedCustomer && (
                <Button type="button" variant="outline" style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }} icon={<UserPlus size={14} />} onClick={() => setIsNewCustomerMode(true)}>
                  عميل جديد (غير مسجل)
                </Button>
              )}
              {(isNewCustomerMode || selectedCustomer) && (
                <Button type="button" variant="outline" style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }} icon={<X size={14} />} onClick={handleClearCustomer}>
                  تغيير العميل
                </Button>
              )}
            </div>

            {/* ── حالة 1: تم اختيار عميل موجود ── */}
            {selectedCustomer && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem 1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--accent-green)', borderRightWidth: '3px' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <strong style={{ fontSize: '1rem' }}>{selectedCustomer.name}</strong>
                    <Badge color="blue">{selectedCustomer.type}</Badge>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    <Phone size={13} /> {selectedCustomer.phone}
                  </div>
                </div>
                <Badge color="green">✓ مسجل</Badge>
              </div>
            )}

            {/* ── حالة 2: البحث عن عميل موجود ── */}
            {!selectedCustomer && !isNewCustomerMode && (
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'relative' }}>
                  <Search size={16} style={{ position: 'absolute', top: '50%', right: '0.75rem', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                  <input
                    type="text"
                    className="input-field"
                    style={{ width: '100%', paddingRight: '2.5rem' }}
                    placeholder="ابحث باسم العميل أو رقم هاتفه..."
                    value={customerSearch}
                    onChange={(e) => { setCustomerSearch(e.target.value); setDropdownOpen(true); }}
                    onFocus={() => setDropdownOpen(true)}
                    onBlur={() => setTimeout(() => setDropdownOpen(false), 200)}
                  />
                </div>
                
                {isDropdownOpen && (
                  <div style={{
                    position: 'absolute', top: '100%', right: 0, left: 0,
                    backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)', marginTop: '0.25rem',
                    zIndex: 20, maxHeight: '220px', overflowY: 'auto',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)'
                  }}>
                    {filteredCustomers.length > 0 ? (
                      filteredCustomers.map(c => (
                        <div
                          key={c.id}
                          onMouseDown={(e) => { e.preventDefault(); handleSelectCustomer(c); }}
                          style={{
                            padding: '0.75rem 1rem', cursor: 'pointer',
                            borderBottom: '1px solid var(--border)',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            transition: 'background-color 0.15s'
                          }}
                          onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                          onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        >
                          <div>
                            <div style={{ fontWeight: '600' }}>{c.name}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{c.phone}</div>
                          </div>
                          <Badge color="blue">{c.type}</Badge>
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        <div>لم يتم العثور على عميل بهذا الاسم</div>
                        <Button type="button" variant="primary" style={{ marginTop: '0.75rem', fontSize: '0.85rem' }} icon={<UserPlus size={14} />} onClick={() => { setIsNewCustomerMode(true); setNewCustomerName(customerSearch); }}>
                          تسجيل كعميل جديد
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── حالة 3: إدخال عميل جديد ── */}
            {isNewCustomerMode && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <UserPlus size={16} style={{ color: 'var(--accent-blue)' }} />
                  <span style={{ fontSize: '0.85rem', color: 'var(--accent-blue)', fontWeight: '600' }}>تسجيل عميل جديد في المنظومة</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                  <div className="input-group">
                    <label className="input-label">اسم العميل</label>
                    <input type="text" className="input-field" placeholder="الاسم الكامل" required value={newCustomerName} onChange={(e) => setNewCustomerName(e.target.value)} />
                  </div>
                  <div className="input-group">
                    <label className="input-label">رقم الهاتف (واتساب)</label>
                    <input type="text" className="input-field" placeholder="01xxxxxxxxx" required value={newCustomerPhone} onChange={(e) => setNewCustomerPhone(e.target.value)} />
                  </div>
                </div>
              </div>
            )}
          </div>

          <hr style={{ borderTop: '1px solid var(--border)' }} />

          {/* ══════ تكوين البطارية (S×P) ══════ */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '1.25rem', backgroundColor: 'var(--bg-tertiary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <Battery size={18} style={{ color: 'var(--accent-blue)' }} />
              <label style={{ fontWeight: '600', fontSize: '1.05rem', color: 'var(--accent-blue)' }}>إعدادات البطارية</label>
            </div>

            {/* نقطة البداية: الكيمياء */}
            <div className="input-group" style={{ marginBottom: '1rem', maxWidth: '300px' }}>
              <label className="input-label" style={{ fontWeight: 'bold' }}>الكيمياء الأساسية (مطلوب)</label>
              <select name="chemistry_used" className="input-field" value={chemistry} onChange={(e) => setChemistry(e.target.value)} style={{ fontSize: '1.1rem' }}>
                <option value="NMC">NMC (الليثيوم أيون - 3.7V)</option>
                <option value="LiFePO4">LiFePO4 (فوسفات الحديد - 3.2V)</option>
              </select>
            </div>

            {/* الحساب الذكي هو الحصري */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                <div className="input-group">
                  <label className="input-label">الفولت المستهدف (V)</label>
                  <input type="number" step="0.1" className="input-field" placeholder="مثال: 48" value={targetVoltage} onChange={(e) => setTargetVoltage(e.target.value)} required={orderType === 'assembly'} />
                </div>
                <div className="input-group">
                  <label className="input-label">السعة المستهدفة (Ah)</label>
                  <input type="number" step="0.1" className="input-field" placeholder="مثال: 20" value={targetAh} onChange={(e) => setTargetAh(e.target.value)} required={orderType === 'assembly'} />
                </div>
                <div className="input-group">
                  <label className="input-label">تيار النظام المستمر (A)</label>
                  <input type="number" step="0.1" className="input-field" placeholder="مثال: 45A" value={targetDrawCurrent} onChange={(e) => setTargetDrawCurrent(e.target.value)} />
                </div>
                <div className="input-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="input-label">نوع الخلية (لحساب P)</label>
                  <select className="input-field" value={selectedCellId} onChange={(e) => {
                    setSelectedCellId(e.target.value);
                    const c = cells.find(cell => cell.id === parseInt(e.target.value));
                    if(c && c.chemistry) setChemistry(c.chemistry);
                  }} required={orderType === 'assembly'}>
                    <option value="">-- اختياري من المخزون --</option>
                    {cells
                      .filter(c => !c.chemistry || c.chemistry === chemistry)
                      .map(c => {
                        const ah = c.capacity_ah ? `${c.capacity_ah}Ah` : '⚠ غير محددة';
                        return (
                          <option key={c.id} value={c.id}>{c.name} ({ah})</option>
                        );
                      })}
                  </select>
                </div>
              </div>

            {/* ── الحسابات التلقائية ── */}
            {s > 0 && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '0.75rem',
                marginTop: '1rem',
                padding: '1rem',
                backgroundColor: 'var(--bg-primary)',
                borderRadius: 'var(--radius-md)',
                border: '1px dashed var(--accent-blue)',
                animation: 'fadeIn 0.3s ease'
              }}>
                {/* تكوين الباك */}
                <div style={calcCardStyle}>
                  <Hash size={18} style={calcIconStyle} />
                  <div>
                    <div style={calcLabelStyle}>تكوين الباك</div>
                    <div style={calcValueStyle}>{packConfig}</div>
                  </div>
                </div>

                {/* عدد الخلايا */}
                <div style={calcCardStyle}>
                  <Battery size={18} style={calcIconStyle} />
                  <div>
                    <div style={calcLabelStyle}>عدد الخلايا</div>
                    <div style={calcValueStyle}>{totalCells} {totalCells !== '—' && 'خلية'}</div>
                  </div>
                </div>

                {/* BMS المطلوب */}
                <div style={calcCardStyle}>
                  <Cpu size={18} style={calcIconStyle} />
                  <div>
                    <div style={calcLabelStyle}>BMS المطلوب</div>
                    <div style={calcValueStyle}>{bmsRecommendation}</div>
                  </div>
                </div>

                {/* الفولت الاسمي */}
                <div style={calcCardStyle}>
                  <Zap size={18} style={{ ...calcIconStyle, color: 'var(--accent-orange)' }} />
                  <div>
                    <div style={calcLabelStyle}>الفولت الاسمي</div>
                    <div style={{ ...calcValueStyle, color: 'var(--accent-orange)' }}>{nominalVoltage}V</div>
                  </div>
                </div>

                {/* تيار تفريغ الباك */}
                <div style={calcCardStyle}>
                  <Zap size={18} style={{ ...calcIconStyle, color: 'var(--accent-red)' }} />
                  <div>
                    <div style={calcLabelStyle}>قدرة الخلايا القصوى</div>
                    <div style={{ ...calcValueStyle, color: 'var(--accent-red)' }}>{packMaxAmps !== '—' ? `${packMaxAmps}A` : '—'}</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ══════ سعر البيع والربحية ══════ */}
          
          {estimatedCellsCost > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid var(--accent-green)', borderRadius: 'var(--radius-md)' }}>
              <div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>تكلفة الخلايا المبدئية:</div>
                <div style={{ fontWeight: 'bold', fontSize: '1.1rem', color: 'var(--text-primary)' }}>{estimatedCellsCost.toLocaleString()} ج.م</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>({totalCells} خلية × {cellCostRetail} ج.م)</div>
              </div>
              
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>الربح المتوقع:</div>
                <div style={{ fontWeight: 'bold', fontSize: '1.1rem', color: expectedProfit > 0 ? 'var(--accent-green)' : (expectedProfit < 0 ? 'var(--accent-red)' : 'var(--text-primary)') }}>
                  {expectedProfit.toLocaleString()} ج.م
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>(غير شامل العمالة وباقي المواد)</div>
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                💰 سعر البيع (ج.م) <span style={{ color: 'var(--accent-red)', fontSize: '0.85rem' }}>*مطلوب</span>
              </label>
              <input
                type="number"
                className="input-field"
                min="0"
                step="0.01"
                placeholder="مثلاً: 5000"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                required
                style={{ fontSize: '1.1rem', fontWeight: '600' }}
              />
            </div>
            <div className="input-group">
              <label className="input-label">الأولوية</label>
              <select name="priority" className="input-field">
                <option value="normal">عادي</option>
                <option value="urgent" style={{ color: 'var(--accent-red)' }}>عاجل</option>
                <option value="low">منخفض</option>
              </select>
            </div>
          </div>

          {orderType === 'repair' && (
            <div className="input-group" style={{ marginTop: '-0.5rem' }}>
              <label className="input-label">العطل المبدئي / شكوى العميل</label>
              <textarea 
                name="notes"
                className="input-field" 
                rows="3" 
                placeholder="الجهاز بيفصل فجأة، يرجى فحص الخلايا..."
              />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <Input name="due_date" label="الموعد المتوقع للتسليم" type="date" />
            <div className="input-group">
              <label className="input-label">الفني المسؤول</label>
              <select name="assigned_to" className="input-field" value={assignedWorker} onChange={(e) => setAssignedWorker(e.target.value)}>
                <option value="1">المدير (الافتراضي)</option>
                {workers.map(w => <option key={w.id} value={w.id}>{w.name} ({w.role === 'admin' ? 'مدير' : 'فني'})</option>)}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <Button variant="outline" type="button" onClick={() => navigate('/orders')}>إلغاء</Button>
            <Button variant="primary" type="submit" disabled={loading}>{loading ? 'جاري الإنشاء...' : 'حفظ وإنشاء الطلب'}</Button>
          </div>

        </form>
      </Card>
    </div>
  );
};
