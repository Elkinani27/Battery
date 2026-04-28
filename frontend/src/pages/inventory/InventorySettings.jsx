import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Trash, Plus, ArrowRight, Layers, Ruler, X, Loader } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { inventoryApi } from '../../api';

/* ============ Sub-Screens ============ */

const CategoriesScreen = ({ categories, onRefresh }) => {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCatAttributes, setNewCatAttributes] = useState([]);
  const [tempAttrLabel, setTempAttrLabel] = useState('');
  const [tempAttrType, setTempAttrType] = useState('text');

  const handleAddCategoryAttribute = () => {
    if (tempAttrLabel.trim()) {
      setNewCatAttributes([...newCatAttributes, { label: tempAttrLabel.trim(), type: tempAttrType }]);
      setTempAttrLabel('');
    }
  };

  const handleRemoveAttribute = (idx) => {
    setNewCatAttributes(newCatAttributes.filter((_, i) => i !== idx));
  };

  const handleAddCategory = async () => {
    if (newCategoryName.trim()) {
      try {
        await inventoryApi.createCategory({ name: newCategoryName.trim(), attributes: newCatAttributes });
        setNewCategoryName('');
        setNewCatAttributes([]);
        onRefresh();
      } catch (err) { customAlert(err.message); }
    }
  };

  const handleDeleteCategory = async (cat) => {
    customConfirm(`هل أنت متأكد من حذف تصنيف "${cat.name}"؟`, async () => {
      try {
        await inventoryApi.deleteCategory(cat.id);
        onRefresh();
      } catch (err) { customAlert(err.message); }
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Existing Categories List */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0, fontSize: '1rem' }}>التصنيفات المسجلة ({categories.length})</h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {categories.map((c, i) => (
            <div key={i} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '0.75rem 1rem',
              backgroundColor: 'var(--bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              transition: 'border-color 0.2s',
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <strong style={{ fontSize: '0.95rem' }}>{c.name}</strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {c.attributes.length > 0 ? c.attributes.map((a, idx) => (
                    <Badge key={idx} color="purple" style={{ fontSize: '0.7rem' }}>
                      {a.label} ({a.type === 'number' ? '#' : 'Aa'})
                    </Badge>
                  )) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>بدون خصائص مخصصة</span>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => handleDeleteCategory(c)} style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.5rem' }}>
                <Trash size={16} />
              </button>
            </div>
          ))}
          {categories.length === 0 && (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد تصنيفات مسجلة حتى الآن.</div>
          )}
        </div>
      </Card>

      {/* Build New Category */}
      <Card>
        <h3 style={{ margin: '0 0 1.25rem 0', fontSize: '1rem' }}>بناء تصنيف جديد</h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="input-group">
            <label className="input-label">اسم التصنيف</label>
            <input
              type="text"
              className="input-field"
              placeholder="مثال: شاشات رقمية، كوابل، مقاومات..."
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
            />
          </div>

          {/* Attribute Builder */}
          <div style={{
            padding: '1rem',
            backgroundColor: 'var(--bg-tertiary)',
            borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--border)',
          }}>
            <label className="input-label" style={{ marginBottom: '0.75rem' }}>الخصائص الديناميكية (حقول يظهرها النظام عند إضافة صنف من هذا التصنيف)</label>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                className="input-field"
                placeholder="اسم الخاصية (مثال: الشدة، القطر، اللون)"
                value={tempAttrLabel}
                onChange={(e) => setTempAttrLabel(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCategoryAttribute())}
                style={{ flex: '1 1 220px' }}
              />
              <select
                className="input-field"
                value={tempAttrType}
                onChange={(e) => setTempAttrType(e.target.value)}
                style={{ flex: '0 0 110px' }}
              >
                <option value="text">نص (Aa)</option>
                <option value="number">رقم (#)</option>
              </select>
              <Button
                variant="outline"
                type="button"
                onClick={handleAddCategoryAttribute}
                icon={<Plus size={16} />}
                style={{ flex: '0 0 auto' }}
                disabled={!tempAttrLabel.trim()}
              >
                إضافة
              </Button>
            </div>

            {newCatAttributes.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1rem' }}>
                {newCatAttributes.map((attr, idx) => (
                  <span key={idx} style={{
                    padding: '0.35rem 0.75rem',
                    backgroundColor: 'var(--accent-purple)',
                    color: 'white',
                    fontSize: '0.8rem',
                    borderRadius: '999px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}>
                    {attr.label}
                    <span style={{ opacity: 0.7 }}>({attr.type === 'number' ? '#' : 'Aa'})</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttribute(idx)}
                      style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', display: 'flex', padding: 0, opacity: 0.8 }}
                    >
                      <X size={14} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <Button
            variant="primary"
            type="button"
            onClick={handleAddCategory}
            disabled={!newCategoryName.trim()}
            style={{ alignSelf: 'flex-start' }}
          >
            حفظ التصنيف
          </Button>
        </div>
      </Card>
    </div>
  );
};

const UnitsScreen = ({ units, onRefresh }) => {
  const [newUnitName, setNewUnitName] = useState('');

  const handleAddUnit = async (e) => {
    e.preventDefault();
    if (newUnitName.trim()) {
      try {
        await inventoryApi.createUnit({ name: newUnitName.trim() });
        setNewUnitName('');
        onRefresh();
      } catch (err) { customAlert(err.message); }
    }
  };

  const handleDeleteUnit = async (unit) => {
    try {
      await inventoryApi.deleteUnit(unit.id);
      onRefresh();
    } catch (err) { customAlert(err.message); }
  };

  return (
    <Card>
      <h3 style={{ margin: '0 0 1.25rem 0', fontSize: '1rem' }}>وحدات القياس المسجلة ({units.length})</h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.25rem' }}>
        {units.map((u, i) => (
          <div key={i} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '0.65rem 1rem',
            backgroundColor: 'var(--bg-tertiary)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border)',
          }}>
            <span style={{ fontWeight: 500 }}>{u.name}</span>
            <button type="button" onClick={() => handleDeleteUnit(u)} style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.5rem' }}>
              <Trash size={16} />
            </button>
          </div>
        ))}
        {units.length === 0 && (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد وحدات قياس.</div>
        )}
      </div>

      <form onSubmit={handleAddUnit} style={{ display: 'flex', gap: '0.5rem' }}>
        <input
          type="text"
          className="input-field"
          placeholder="اكتب اسم الوحدة الجديدة..."
          value={newUnitName}
          onChange={(e) => setNewUnitName(e.target.value)}
          required
          style={{ flex: 1 }}
        />
        <Button variant="primary" type="submit" disabled={!newUnitName.trim()}>إضافة</Button>
      </form>
    </Card>
  );
};


/* ============ Main Page ============ */

export const InventorySettings = () => {
  const navigate = useNavigate();
  const [activeScreen, setActiveScreen] = useState('categories');

  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cats, unitsList] = await Promise.all([
        inventoryApi.getCategories().catch(() => []),
        inventoryApi.getUnits().catch(() => []),
      ]);
      setCategories(cats || []);
      setUnits(unitsList || []);
    } catch { /* */ }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const screens = [
    { id: 'categories', label: 'التصنيفات والخصائص', icon: <Layers size={18} /> },
    { id: 'units', label: 'وحدات القياس', icon: <Ruler size={18} /> },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button
          onClick={() => navigate('/inventory')}
          style={{
            background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
            color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center',
            padding: '0.5rem',
          }}
        >
          <ArrowRight size={20} />
        </button>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 'bold', margin: 0 }}>إدارة المخزون</h1>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>تهيئة التصنيفات، الخصائص، ووحدات القياس</span>
        </div>
      </div>

      {/* Internal Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
        {screens.map(s => (
          <button
            key={s.id}
            onClick={() => setActiveScreen(s.id)}
            style={{
              background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer',
              fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit',
              color: activeScreen === s.id ? 'var(--accent-blue)' : 'var(--text-secondary)',
              borderBottom: activeScreen === s.id ? '2px solid var(--accent-blue)' : '2px solid transparent',
              whiteSpace: 'nowrap', fontSize: '0.95rem',
            }}
          >
            {s.icon}
            {s.label}
          </button>
        ))}
      </div>

      {/* Screen Content */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>
      ) : activeScreen === 'categories' ? (
        <CategoriesScreen categories={categories} onRefresh={loadData} />
      ) : null}

      {!loading && activeScreen === 'units' && (
        <UnitsScreen units={units} onRefresh={loadData} />
      )}

    </div>
  );
};
