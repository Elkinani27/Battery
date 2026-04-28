import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Loader, Wrench, Plus, TrendingDown } from 'lucide-react';
import { fixedAssetsApi } from '../../api';
import { customAlert } from '../../store/modalStore';

export const FixedAssets = () => {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', category: 'معدات', purchase_cost: '', purchase_date: '', useful_life_months: 60, salvage_value: 0 });
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setAssets(await fixedAssetsApi.list('active')); } catch {}
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const createAsset = async () => {
    if (!form.name || !form.purchase_cost) return customAlert('يرجى إدخال الاسم وتكلفة الشراء');
    setSubmitting(true);
    try {
      await fixedAssetsApi.create({
        ...form,
        purchase_cost: parseFloat(form.purchase_cost),
        salvage_value: parseFloat(form.salvage_value) || 0,
        useful_life_months: parseInt(form.useful_life_months) || 60,
        purchase_date: form.purchase_date || new Date().toISOString().split('T')[0],
      });
      customAlert('تم إضافة الأصل بنجاح ✅');
      setShowCreate(false);
      setForm({ name: '', category: 'معدات', purchase_cost: '', purchase_date: '', useful_life_months: 60, salvage_value: 0 });
      load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const runDepreciation = async (asset) => {
    setSubmitting(true);
    try {
      await fixedAssetsApi.depreciate(asset.id, { entry_date: new Date().toISOString().split('T')[0] });
      customAlert('تم تسجيل قسط الإهلاك بنجاح ✅');
      load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;

  const totalCost = assets.reduce((s, a) => s + (Number(a.purchase_cost) || 0), 0);
  const totalDepreciated = assets.reduce((s, a) => s + (Number(a.accumulated_depreciation) || 0), 0);
  const netValue = totalCost - totalDepreciated;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(135deg, rgba(34,197,94,0.12) 0%, var(--bg-secondary) 100%)', borderBottom: '4px solid var(--accent-green)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(34,197,94,0.15)', padding: '0.75rem', borderRadius: '12px' }}>
            <Wrench size={28} color="var(--accent-green)" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>الأصول الثابتة والإهلاك</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>إدارة المعدات والأدوات وحساب الإهلاك الشهري</p>
          </div>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setShowCreate(true)}>إضافة أصل</Button>
      </Card>

      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-blue)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>عدد الأصول</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{assets.length}</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-green)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>تكلفة الشراء الإجمالية</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{totalCost.toLocaleString()} ج</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-orange)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>الإهلاك المتراكم</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: 'var(--accent-orange)' }}>{totalDepreciated.toLocaleString()} ج</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-purple)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>صافي القيمة الدفترية</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: 'var(--accent-purple)' }}>{netValue.toLocaleString()} ج</div>
        </Card>
      </div>

      {/* Asset Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
        {assets.map(a => {
          const cost = Number(a.purchase_cost) || 0;
          const depreciated = Number(a.accumulated_depreciation) || 0;
          const monthly = Number(a.monthly_depreciation) || 0;
          const pct = cost > 0 ? Math.round((depreciated / cost) * 100) : 0;
          return (
            <Card key={a.id} style={{ borderTop: '3px solid var(--accent-green)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{a.name}</h3>
                  <Badge color="blue">{a.category || 'أصل ثابت'}</Badge>
                </div>
                <Badge color={pct >= 100 ? 'red' : 'green'}>{pct}% مُهلك</Badge>
              </div>
              <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>تكلفة الشراء</span>
                  <strong>{cost.toLocaleString()} ج</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>القسط الشهري</span>
                  <strong style={{ color: 'var(--accent-orange)' }}>{monthly.toLocaleString()} ج</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>صافي القيمة</span>
                  <strong style={{ color: 'var(--accent-purple)' }}>{(cost - depreciated).toLocaleString()} ج</strong>
                </div>
                {/* Depreciation bar */}
                <div style={{ height: '6px', borderRadius: '3px', backgroundColor: 'var(--bg-tertiary)', overflow: 'hidden', marginTop: '0.25rem' }}>
                  <div style={{ height: '100%', width: `${Math.min(pct, 100)}%`, backgroundColor: pct >= 100 ? 'var(--accent-red)' : 'var(--accent-green)', transition: 'width 0.5s' }} />
                </div>
              </div>
              {pct < 100 && (
                <Button variant="outline" style={{ width: '100%', marginTop: '0.75rem' }} icon={<TrendingDown size={14} />} onClick={() => runDepreciation(a)} disabled={submitting}>
                  تسجيل قسط إهلاك
                </Button>
              )}
            </Card>
          );
        })}
        {assets.length === 0 && <div style={{ color: 'var(--text-secondary)', padding: '2rem', textAlign: 'center' }}>لا يوجد أصول ثابتة مسجلة</div>}
      </div>

      {/* Create Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="إضافة أصل ثابت جديد">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">اسم الأصل *</label><input type="text" className="input-field" value={form.name} onChange={e => setForm(p => ({...p, name: e.target.value}))} placeholder="مثال: جهاز لحام نقطي" /></div>
          <div className="input-group"><label className="input-label">الفئة</label>
            <select className="input-field" value={form.category} onChange={e => setForm(p => ({...p, category: e.target.value}))}>
              <option value="معدات">معدات</option><option value="أجهزة">أجهزة</option><option value="أثاث">أثاث</option><option value="مركبات">مركبات</option><option value="أخرى">أخرى</option>
            </select>
          </div>
          <div className="input-group"><label className="input-label">تكلفة الشراء (ج) *</label><input type="number" className="input-field" value={form.purchase_cost} onChange={e => setForm(p => ({...p, purchase_cost: e.target.value}))} min="0" step="any" /></div>
          <div className="input-group"><label className="input-label">تاريخ الشراء</label><input type="date" className="input-field" value={form.purchase_date} onChange={e => setForm(p => ({...p, purchase_date: e.target.value}))} /></div>
          <div className="input-group"><label className="input-label">العمر الافتراضي (بالأشهر)</label><input type="number" className="input-field" value={form.useful_life_months} onChange={e => setForm(p => ({...p, useful_life_months: e.target.value}))} min="1" /></div>
          <div className="input-group"><label className="input-label">القيمة التخريدية (ج)</label><input type="number" className="input-field" value={form.salvage_value} onChange={e => setForm(p => ({...p, salvage_value: e.target.value}))} min="0" step="any" /></div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="outline" style={{ flex: 1 }} onClick={() => setShowCreate(false)}>إلغاء</Button>
            <Button variant="primary" style={{ flex: 1 }} onClick={createAsset} disabled={submitting}>{submitting ? 'جاري...' : 'إضافة'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
