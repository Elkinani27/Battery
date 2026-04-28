import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Calculator as CalcIcon, Zap, Battery, Cpu, AlertTriangle, DollarSign, ChevronDown, ChevronUp, Loader, Trash, Plus } from 'lucide-react';
import { calculatorApi, inventoryApi } from '../../api';
import { customAlert } from '../../store/modalStore';
import { buildDisplayName } from '../../utils/buildDisplayName';

export const Calculator = () => {
  const [form, setForm] = useState({ target_voltage: '', target_capacity_ah: '', chemistry: '', target_current_a: '' });
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState(null);
  const [expandedIdx, setExpandedIdx] = useState(null);

  // Inventory logic for autocomplete dropdowns
  const [inventoryCells, setInventoryCells] = useState([]);
  const [inventoryMaterials, setInventoryMaterials] = useState([]);
  const [inventoryCategories, setInventoryCategories] = useState([]);
  const [activeDropdown, setActiveDropdown] = useState(null); // "optIdx-matIdx"

  React.useEffect(() => {
    const fetchInv = async () => {
      try {
        const [cats, mats] = await Promise.all([
          inventoryApi.getCategories().catch(() => []),
          inventoryApi.getMaterials().catch(() => [])
        ]);
        setInventoryCategories(cats || []);
        // Filter cells from materials by category name
        const cellCat = (cats || []).find(c => c.name === 'Cell');
        const cellItems = cellCat ? (mats || []).filter(m => m.category_id === cellCat.id) : [];
        setInventoryCells(cellItems);
        setInventoryMaterials(mats || []);
      } catch (err) {}
    };
    fetchInv();
  }, []);

  // Pricing modal
  const [pricingOption, setPricingOption] = useState(null);
  const [profitType, setProfitType] = useState('percent');
  const [profitValue, setProfitValue] = useState('');
  const [pricingResult, setPricingResult] = useState(null);

  const handleCalculate = async (e) => {
    e.preventDefault();
    if (!form.chemistry) return customAlert('اختر الكيمياء أولاً');
    setLoading(true);
    setOptions(null);
    setExpandedIdx(null);
    try {
      const payload = {
        target_voltage: parseFloat(form.target_voltage),
        target_capacity_ah: parseFloat(form.target_capacity_ah),
        chemistry: form.chemistry,
      };
      if (form.target_current_a) {
        payload.target_current_a = parseFloat(form.target_current_a);
      }
      const result = await calculatorApi.calculate(payload);
      // Transform material names to match Inventory display names
      const opts = (result.options || []).map(opt => ({
        ...opt,
        materials: opt.materials.map(m => {
          if (m.attributes_data && m.category_id) {
            // Use the same buildDisplayName as Inventory page
            const displayName = buildDisplayName(m, inventoryCategories);
            return { ...m, name: displayName };
          }
          return m;
        })
      }));
      setOptions(opts);
    } catch (err) {
      customAlert(err.message || 'حدث خطأ في الحساب');
    } finally {
      setLoading(false);
    }
  };

  const handlePrice = async () => {
    if (!pricingOption || !profitValue) return;
    try {
      const result = await calculatorApi.price({
        total_cost: pricingOption.total_cost,
        profit_type: profitType,
        profit_value: parseFloat(profitValue),
      });
      setPricingResult(result);
    } catch (err) {
      customAlert(err.message);
    }
  };

  const updateMaterial = (optIdx, matIdx, field, value) => {
    setOptions(prev => {
      const newOpts = [...prev];
      const opt = { ...newOpts[optIdx] };
      const mats = [...opt.materials];
      const m = { ...mats[matIdx], [field]: value };
      if (field === 'qty' || field === 'unit_cost') {
        const q = parseFloat(m.qty) || 0;
        const uc = parseFloat(m.unit_cost) || 0;
        m.total_cost = Number((q * uc).toFixed(2));
      }
      mats[matIdx] = m;
      opt.materials = mats;
      
      // Recalculate total
      opt.total_cost = mats.reduce((sum, item) => sum + (parseFloat(item.total_cost) || 0), 0);
      if (opt.bms) opt.total_cost += (parseFloat(opt.bms.cost) || 0);
      opt.total_cost = Number(opt.total_cost.toFixed(2));
      
      newOpts[optIdx] = opt;
      // also update pricingOption if it is currently selected
      if (pricingOption && pricingOption.cell_name === opt.cell_name && pricingOption.pack_specs.capacity_ah === opt.pack_specs.capacity_ah) {
          setPricingOption(opt);
          setPricingResult(null); // prompt recount
      }
      return newOpts;
    });
  };

  const removeMaterial = (optIdx, matIdx) => {
    setOptions(prev => {
      const newOpts = [...prev];
      const opt = { ...newOpts[optIdx] };
      const mats = opt.materials.filter((_, i) => i !== matIdx);
      opt.materials = mats;
      opt.total_cost = mats.reduce((sum, item) => sum + (parseFloat(item.total_cost) || 0), 0) + (opt.bms ? parseFloat(opt.bms.cost) || 0 : 0);
      opt.total_cost = Number(opt.total_cost.toFixed(2));
      newOpts[optIdx] = opt;
      if (pricingOption && pricingOption.cell_name === opt.cell_name) setPricingOption(opt);
      return newOpts;
    });
  };

  const addCustomMaterial = (optIdx) => {
    setOptions(prev => {
      const newOpts = [...prev];
      const opt = { ...newOpts[optIdx] };
      opt.materials = [...opt.materials, { name: 'صنف إضافي', category: 'مخصص', qty: 1, unit: 'قطعة', unit_cost: 0, total_cost: 0 }];
      newOpts[optIdx] = opt;
      return newOpts;
    });
  };

  const chemLabel = { li_ion: 'Li-ion', lifepo4: 'LiFePO4', lto: 'LTO' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <CalcIcon size={28} style={{ color: 'var(--accent-blue)' }} />
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>آلة حاسبة البطارية</h1>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>تقدير التكوين والتكلفة — لا تسحب من المخزون</p>
        </div>
      </div>

      {/* Input Form */}
      <Card style={{ padding: '1.5rem' }}>
        <form onSubmit={handleCalculate} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="input-group" style={{ flex: '1', minWidth: '150px' }}>
            <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Zap size={14} /> الفولت المطلوب (V)
            </label>
            <input type="number" step="0.1" className="input-field" placeholder="مثال: 48" required
              value={form.target_voltage} onChange={e => setForm({ ...form, target_voltage: e.target.value })} />
          </div>
          <div className="input-group" style={{ flex: '1', minWidth: '150px' }}>
            <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Battery size={14} /> السعة المطلوبة (Ah)
            </label>
            <input type="number" step="0.1" className="input-field" placeholder="مثال: 15" required
              value={form.target_capacity_ah} onChange={e => setForm({ ...form, target_capacity_ah: e.target.value })} />
          </div>
          <div className="input-group" style={{ flex: '1', minWidth: '150px' }}>
            <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Zap size={14} /> تيار التطبيق (A)
            </label>
            <input type="number" step="0.1" className="input-field" placeholder="مثال: 30 (اختياري)"
              value={form.target_current_a} onChange={e => setForm({ ...form, target_current_a: e.target.value })} />
          </div>
          <div className="input-group" style={{ flex: '1', minWidth: '180px' }}>
            <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Cpu size={14} /> الكيمياء
            </label>
            <select className="input-field" required value={form.chemistry}
              onChange={e => setForm({ ...form, chemistry: e.target.value })}>
              <option value="" disabled>-- اختر الكيمياء --</option>
              <option value="li_ion">Li-ion (NMC/NCA)</option>
              <option value="lifepo4">LiFePO4</option>
              <option value="lto">LTO</option>
            </select>
          </div>
          <Button variant="primary" type="submit" disabled={loading}
            style={{ height: '42px', minWidth: '140px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
            {loading ? <Loader size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <CalcIcon size={18} />}
            {loading ? 'جاري الحساب...' : 'احسب'}
          </Button>
        </form>
      </Card>

      {/* Results */}
      {options !== null && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {options.length === 0 ? (
            <Card style={{ padding: '3rem', textAlign: 'center' }}>
              <AlertTriangle size={40} style={{ color: 'var(--accent-amber)', marginBottom: '1rem' }} />
              <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem' }}>لا توجد خلايا من كيمياء {chemLabel[form.chemistry]} في المخزون</p>
            </Card>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ fontSize: '1.2rem', fontWeight: '600' }}>
                  {options.length} خيار متاح — {form.target_voltage}V / {form.target_capacity_ah}Ah / {chemLabel[form.chemistry]}
                </h2>
              </div>

              {options.map((opt, idx) => (
                <Card key={idx} style={{
                  padding: 0, overflow: 'hidden',
                  border: opt.available ? '1px solid rgba(16,185,129,0.3)' : '1px solid rgba(239,68,68,0.3)',
                }}>
                  {/* Option Header */}
                  <div style={{
                    padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    flexWrap: 'wrap', gap: '0.75rem', cursor: 'pointer',
                    background: opt.available
                      ? 'linear-gradient(135deg, rgba(16,185,129,0.05), transparent)'
                      : 'linear-gradient(135deg, rgba(239,68,68,0.05), transparent)',
                  }} onClick={() => setExpandedIdx(expandedIdx === idx ? null : idx)}>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                      <div>
                        <strong style={{ fontSize: '1.05rem' }}>{opt.cell_name}</strong>
                        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.3rem', flexWrap: 'wrap' }}>
                          <Badge color="blue">{opt.s_count}S{opt.p_count}P</Badge>
                          <Badge color="gray">{opt.total_cells} خلية</Badge>
                          <Badge color={opt.available ? 'green' : 'red'}>{opt.available ? 'متاح ✓' : 'تحذيرات !'}</Badge>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
                      {/* Pack Specs Mini */}
                      <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        <span>{opt.pack_specs.nominal_voltage}V</span>
                        <span>{opt.pack_specs.capacity_ah}Ah</span>
                        <span>{opt.pack_specs.energy_wh}Wh</span>
                        <span>{opt.pack_specs.max_continuous_a}A</span>
                      </div>

                      {/* Price */}
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '1.3rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>
                          {opt.total_cost.toLocaleString()} ج
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>تكلفة الإنتاج</div>
                      </div>

                      {expandedIdx === idx ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {expandedIdx === idx && (
                    <div style={{ borderTop: '1px solid var(--border)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                      {/* Pack Specs Full */}
                      <div>
                        <h4 style={{ fontSize: '0.9rem', color: 'var(--accent-blue)', marginBottom: '0.5rem' }}>مواصفات الباك</h4>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
                          {[
                            ['الفولت الاسمي', `${opt.pack_specs.nominal_voltage}V`],
                            ['فولت الشحن', `${opt.pack_specs.charge_voltage}V`],
                            ['فولت القطع', `${opt.pack_specs.cutoff_voltage}V`],
                            ['السعة', `${opt.pack_specs.capacity_ah}Ah`],
                            ['الطاقة', `${opt.pack_specs.energy_wh}Wh`],
                            ['التيار المستمر', `${opt.pack_specs.max_continuous_a}A`],
                            ['التيار النبضي', `${opt.pack_specs.max_pulse_a}A`],
                          ].map(([label, val], i) => (
                            <div key={i} style={{ padding: '0.5rem 0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                              <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{label}</div>
                              <div style={{ fontSize: '0.95rem', fontWeight: '600' }}>{val}</div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* BMS */}
                      {opt.bms && (
                        <div style={{ padding: '0.75rem', backgroundColor: 'rgba(139,92,246,0.08)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(139,92,246,0.2)' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--accent-purple)', fontWeight: '600' }}>BMS: </span>
                          <span style={{ fontWeight: '500' }}>{opt.bms.name}</span>
                          <span style={{ color: 'var(--text-secondary)', marginRight: '1rem' }}> — {opt.bms.cost} ج</span>
                          {opt.bms.stock_qty <= 0 && <Badge color="red">غير متوفر</Badge>}
                        </div>
                      )}

                      {/* Materials Table — Editable BOM with Inventory Autocomplete */}
                      <div>
                        <h4 style={{ fontSize: '0.9rem', color: 'var(--accent-blue)', marginBottom: '0.5rem' }}>تفصيل التكلفة</h4>
                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                            <thead>
                              <tr style={{ borderBottom: '2px solid var(--border)' }}>
                                <th style={{ textAlign: 'right', padding: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', width: '35%' }}>المادة</th>
                                <th style={{ textAlign: 'center', padding: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', width: '12%' }}>التصنيف</th>
                                <th style={{ textAlign: 'center', padding: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', width: '15%' }}>الكمية</th>
                                <th style={{ textAlign: 'center', padding: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', width: '12%' }}>سعر الوحدة</th>
                                <th style={{ textAlign: 'center', padding: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', width: '12%' }}>الإجمالي</th>
                                <th style={{ textAlign: 'center', padding: '0.5rem', width: '35px' }}></th>
                              </tr>
                            </thead>
                            <tbody>
                              {opt.materials.map((m, mi) => {
                                const dropdownKey = `${idx}-${mi}`;
                                const isDropdownOpen = activeDropdown === dropdownKey;
                                const isCustom = m.category === 'مخصص';

                                // Build category-specific items from inventory
                                // Uses buildDisplayName to show the SAME names as in the Inventory page
                                const getInventoryItems = () => {
                                  if (m.category === 'Cell') {
                                    return inventoryCells.map(c => {
                                      const displayName = buildDisplayName(c, inventoryCategories);
                                      return { 
                                        name: displayName, 
                                        unit_cost: c.unit_cost || 0, 
                                        unit: c.unit_label || 'قطعة',
                                        stock: c.stock_qty,
                                      };
                                    });
                                  }
                                  if (isCustom) {
                                    return inventoryMaterials.map(im => {
                                        const displayName = buildDisplayName(im, inventoryCategories);
                                        const cat = inventoryCategories.find(c => c.id === im.category_id);
                                        return { name: displayName, unit_cost: im.unit_cost || 0, unit: im.unit_label || 'وحدة', stock: im.stock_qty, cat: cat?.name || '' };
                                    });
                                  }
                                  // For specific categories: BMS, Nickel Strip, Connector, etc.
                                  const catObj = inventoryCategories.find(c => 
                                    c.name === m.category || 
                                    c.name.toLowerCase() === m.category.toLowerCase()
                                  );
                                  if (catObj) {
                                    return inventoryMaterials
                                      .filter(im => im.category_id === catObj.id)
                                      .map(im => ({ 
                                        name: buildDisplayName(im, inventoryCategories), 
                                        unit_cost: im.unit_cost || 0, 
                                        unit: im.unit_label || 'وحدة', 
                                        stock: im.stock_qty,
                                      }));
                                  }
                                  // Fallback: show all materials
                                  return inventoryMaterials.map(im => {
                                    const cat = inventoryCategories.find(c => c.id === im.category_id);
                                    const displayName = buildDisplayName(im, inventoryCategories);
                                    return { name: displayName, unit_cost: im.unit_cost || 0, unit: im.unit_label || 'وحدة', stock: im.stock_qty, cat: cat?.name || '' };
                                  });
                                };

                                const allItems = getInventoryItems();
                                const searchQuery = (m.name || '').toLowerCase();
                                const filteredItems = isDropdownOpen && searchQuery
                                  ? allItems.filter(item => item.name.toLowerCase().includes(searchQuery)) 
                                  : allItems;

                                return (
                                <tr key={mi} style={{ borderBottom: '1px solid var(--border)' }}>
                                  {/* Material Name — Autocomplete from inventory */}
                                  <td style={{ padding: '0.4rem 0.5rem', position: 'relative' }}>
                                    <div style={{ flex: 1, position: 'relative' }}>
                                      <input 
                                        type="text" 
                                        className="input-field" 
                                        placeholder={`ابحث في ${m.category}...`}
                                        style={{ 
                                          padding: '0.35rem 0.5rem', fontSize: '0.85rem', width: '100%',
                                          border: isDropdownOpen ? '1px solid var(--accent-blue)' : '1px solid var(--border)', 
                                          background: 'var(--bg-secondary)',
                                          borderRadius: 'var(--radius-sm)',
                                        }} 
                                        value={m.name}
                                        onChange={(e) => updateMaterial(idx, mi, 'name', e.target.value)}
                                        onFocus={() => setActiveDropdown(dropdownKey)}
                                        onBlur={() => setTimeout(() => setActiveDropdown(null), 200)}
                                      />
                                      {/* Dropdown */}
                                      {isDropdownOpen && (
                                        <div style={{ 
                                          position: 'absolute', top: 'calc(100% + 4px)', right: 0, left: 0, 
                                          backgroundColor: 'var(--bg-primary)', 
                                          border: '1px solid var(--accent-blue)', 
                                          borderRadius: 'var(--radius-md)', 
                                          zIndex: 50, 
                                          maxHeight: '200px', overflowY: 'auto',
                                          boxShadow: '0 8px 25px rgba(0, 0, 0, 0.35)',
                                        }}>
                                          {/* Category header */}
                                          <div style={{ 
                                            padding: '0.4rem 0.75rem', 
                                            backgroundColor: 'rgba(59, 130, 246, 0.08)',
                                            borderBottom: '1px solid var(--border)',
                                            fontSize: '0.75rem', color: 'var(--accent-blue)', fontWeight: '600',
                                            position: 'sticky', top: 0, zIndex: 1,
                                          }}>
                                            {isCustom ? 'كل المخزون' : m.category} — {filteredItems.length} صنف
                                          </div>
                                          {filteredItems.length === 0 ? (
                                            <div style={{ padding: '1rem', fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                                              لا توجد نتائج مطابقة
                                            </div>
                                          ) : (
                                            filteredItems.map((fItem, fIdx) => (
                                              <div 
                                                key={fIdx} 
                                                onMouseDown={(e) => {
                                                  e.preventDefault();
                                                  setOptions(prev => {
                                                    const newOpts = [...prev];
                                                    const o = { ...newOpts[idx] };
                                                    const ms = [...o.materials];
                                                    const updated = { ...ms[mi], name: fItem.name, unit_cost: fItem.unit_cost, unit: fItem.unit };
                                                    updated.total_cost = Number(((parseFloat(updated.qty) || 0) * fItem.unit_cost).toFixed(2));
                                                    ms[mi] = updated;
                                                    o.materials = ms;
                                                    o.total_cost = ms.reduce((s, it) => s + (parseFloat(it.total_cost) || 0), 0) + (o.bms ? parseFloat(o.bms.cost) || 0 : 0);
                                                    o.total_cost = Number(o.total_cost.toFixed(2));
                                                    newOpts[idx] = o;
                                                    return newOpts;
                                                  });
                                                  setActiveDropdown(null);
                                                }} 
                                                style={{ 
                                                  padding: '0.5rem 0.75rem', cursor: 'pointer', 
                                                  borderBottom: '1px solid var(--border)', 
                                                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                                  transition: 'background 0.15s',
                                                }}
                                                onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.08)'}
                                                onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                              >
                                                <div style={{ fontWeight: '500', fontSize: '0.85rem' }}>{fItem.name}</div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                                                  <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)', fontWeight: '600' }}>{fItem.unit_cost} ج</span>
                                                  <span style={{ fontSize: '0.7rem', color: fItem.stock > 0 ? 'var(--text-secondary)' : 'var(--accent-red)' }}>
                                                    {fItem.stock > 0 ? `${fItem.stock} متاح` : 'نفد'}
                                                  </span>
                                                </div>
                                              </div>
                                            ))
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </td>

                                  {/* Category Badge */}
                                  <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>
                                    <span style={{ 
                                      display: 'inline-block', padding: '0.15rem 0.5rem', 
                                      borderRadius: 'var(--radius-full)', fontSize: '0.75rem', fontWeight: '500',
                                      backgroundColor: isCustom ? 'rgba(139,92,246,0.1)' : 'rgba(59,130,246,0.1)', 
                                      color: isCustom ? 'var(--accent-purple)' : 'var(--accent-blue)',
                                      border: `1px solid ${isCustom ? 'rgba(139,92,246,0.2)' : 'rgba(59,130,246,0.2)'}`,
                                    }}>{m.category}</span>
                                  </td>

                                  {/* Quantity */}
                                  <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem' }}>
                                      <input type="number" step="any" className="input-field" 
                                        style={{ width: '60px', padding: '0.25rem', fontSize: '0.85rem', textAlign: 'center', borderRadius: 'var(--radius-sm)' }} 
                                        value={m.qty !== undefined ? m.qty : ''} 
                                        onChange={(e) => updateMaterial(idx, mi, 'qty', e.target.value)} />
                                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{m.unit}</span>
                                    </div>
                                  </td>

                                  {/* Unit Cost */}
                                  <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>
                                    <span style={{ fontWeight: '500' }}>{m.unit_cost} ج</span>
                                  </td>

                                  {/* Total */}
                                  <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center', fontWeight: '600', color: 'var(--accent-green)' }}>
                                    {(typeof m.total_cost === 'number' ? m.total_cost : 0).toLocaleString()} ج
                                  </td>

                                  {/* Delete */}
                                  <td style={{ padding: '0.4rem', textAlign: 'center' }}>
                                    <button type="button" onClick={() => removeMaterial(idx, mi)} 
                                      style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer', opacity: 0.6, transition: 'opacity 0.15s' }} 
                                      onMouseOver={(e) => e.currentTarget.style.opacity = '1'}
                                      onMouseOut={(e) => e.currentTarget.style.opacity = '0.6'}
                                      title="إزالة الصنف">
                                      <Trash size={15} />
                                    </button>
                                  </td>
                                </tr>
                                );
                              })}

                              {/* Add Custom Row */}
                              <tr>
                                <td colSpan="6" style={{ padding: '0.5rem' }}>
                                  <Button variant="outline" type="button" onClick={() => addCustomMaterial(idx)} 
                                    style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                    <Plus size={14} /> إضافة صنف مخصص
                                  </Button>
                                </td>
                              </tr>

                              {/* Total Row */}
                              <tr style={{ backgroundColor: 'var(--bg-tertiary)' }}>
                                <td colSpan="4" style={{ padding: '0.75rem', fontWeight: 'bold', textAlign: 'left' }}>إجمالي تكلفة الإنتاج</td>
                                <td colSpan="2" style={{ padding: '0.75rem', textAlign: 'center', fontWeight: 'bold', fontSize: '1.1rem', color: 'var(--accent-green)' }}>
                                  {opt.total_cost.toLocaleString()} ج
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Warnings */}
                      {opt.warnings.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                          {opt.warnings.map((w, wi) => (
                            <div key={wi} style={{
                              padding: '0.4rem 0.75rem', borderRadius: 'var(--radius-sm)', fontSize: '0.8rem',
                              backgroundColor: w.includes('⚠️') ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.08)',
                              color: w.includes('⚠️') ? 'var(--accent-red)' : 'var(--accent-green)',
                              border: `1px solid ${w.includes('⚠️') ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)'}`,
                            }}>{w}</div>
                          ))}
                        </div>
                      )}

                      {/* Pricing Button */}
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <Button variant="primary" icon={<DollarSign size={16} />}
                          onClick={() => { setPricingOption(opt); setPricingResult(null); setProfitValue(''); }}>
                          تسعير هذا الخيار
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              ))}
            </>
          )}
        </div>
      )}

      {/* Pricing Modal */}
      <Modal isOpen={!!pricingOption} onClose={() => setPricingOption(null)} title="تسعير الباك" maxWidth="500px">
        {pricingOption && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>تكلفة الإنتاج</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-blue)' }}>{pricingOption.total_cost.toLocaleString()} ج</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                {pricingOption.cell_name} — {pricingOption.s_count}S{pricingOption.p_count}P
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">نوع الربح</label>
              <select className="input-field" value={profitType} onChange={e => { setProfitType(e.target.value); setPricingResult(null); }}>
                <option value="percent">نسبة مئوية (%)</option>
                <option value="amount">مبلغ ثابت (ج)</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">{profitType === 'percent' ? 'نسبة الربح (%)' : 'مبلغ الربح (ج)'}</label>
              <input type="number" step="0.01" className="input-field"
                placeholder={profitType === 'percent' ? 'مثال: 20' : 'مثال: 1000'}
                value={profitValue} onChange={e => { setProfitValue(e.target.value); setPricingResult(null); }} />
            </div>

            <Button variant="primary" onClick={handlePrice} disabled={!profitValue}
              style={{ width: '100%' }}>
              احسب السعر النهائي
            </Button>

            {pricingResult && (
              <div style={{
                padding: '1.25rem', borderRadius: 'var(--radius-md)', textAlign: 'center',
                background: 'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(59,130,246,0.1))',
                border: '1px solid rgba(16,185,129,0.3)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', marginBottom: '0.75rem' }}>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>التكلفة</div>
                    <div style={{ fontWeight: '600' }}>{pricingResult.total_cost.toLocaleString()} ج</div>
                  </div>
                  <div style={{ fontSize: '1.5rem', color: 'var(--text-secondary)' }}>+</div>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>الربح</div>
                    <div style={{ fontWeight: '600', color: 'var(--accent-amber)' }}>{pricingResult.profit_amount.toLocaleString()} ج</div>
                  </div>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>السعر النهائي للعميل</div>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>
                  {pricingResult.final_price.toLocaleString()} ج
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
