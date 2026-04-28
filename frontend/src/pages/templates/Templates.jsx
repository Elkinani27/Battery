import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Loader, Layout, Plus, Eye, Trash2, Battery, Zap } from 'lucide-react';
import { templatesApi, inventoryApi } from '../../api';
import { customAlert, customConfirm } from '../../store/modalStore';

export const Templates = () => {
  const [templates, setTemplates] = useState([]);
  const [chemistries, setChemistries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '', chemistry_id: 1, series_count: '', parallel_count: '', total_cells: '',
    nominal_voltage: '', capacity_ah: '', target_app: '', estimated_cost: '',
    suggested_price: '', warranty_months: '', assembly_notes: '',
  });

  const load = async () => { setLoading(true); try { setTemplates(await templatesApi.list()); setChemistries(await inventoryApi.getChemistry().catch(() => [])); } catch {} finally { setLoading(false); } };
  useEffect(() => { load(); }, []);

  const createTemplate = async () => {
    if (!form.name || !form.series_count || !form.parallel_count) return customAlert('يرجى ملء الحقول المطلوبة');
    setSubmitting(true);
    try {
      const s = parseInt(form.series_count), p = parseInt(form.parallel_count);
      await templatesApi.create({
        ...form, chemistry_id: parseInt(form.chemistry_id),
        series_count: s, parallel_count: p, total_cells: s * p,
        nominal_voltage: parseFloat(form.nominal_voltage) || s * 3.7,
        capacity_ah: parseFloat(form.capacity_ah) || 0,
        estimated_cost: parseFloat(form.estimated_cost) || null,
        suggested_price: parseFloat(form.suggested_price) || null,
        warranty_months: parseInt(form.warranty_months) || null,
      });
      customAlert('تم إنشاء القالب بنجاح ✅'); setShowCreate(false);
      setForm({ name: '', chemistry_id: 1, series_count: '', parallel_count: '', total_cells: '', nominal_voltage: '', capacity_ah: '', target_app: '', estimated_cost: '', suggested_price: '', warranty_months: '', assembly_notes: '' });
      load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const viewDetail = async (t) => {
    try {
      const data = await templatesApi.get(t.id);
      setDetailData(data); setDetail(t);
    } catch { customAlert('خطأ في تحميل التفاصيل'); }
  };

  const deleteTemplate = async (t) => {
    if (await customConfirm(`حذف القالب "${t.name}"?`)) {
      try { await templatesApi.delete(t.id); customAlert('تم الحذف ✅'); load(); } catch (err) { customAlert(err.message); }
    }
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(135deg, rgba(59,130,246,0.12), var(--bg-secondary))', borderBottom: '4px solid var(--accent-blue)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(59,130,246,0.15)', padding: '0.75rem', borderRadius: '12px' }}><Layout size={28} color="var(--accent-blue)" /></div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>قوالب تصميم البطاريات</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>حفظ وإعادة استخدام تصاميم الباكات الجاهزة</p>
          </div>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setShowCreate(true)}>قالب جديد</Button>
      </Card>

      {/* Template Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
        {templates.map(t => (
          <Card key={t.id} style={{ borderTop: '3px solid var(--accent-blue)', position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ margin: 0 }}>{t.name}</h3>
                {t.chemistry_name && <Badge color="blue">{t.chemistry_name}</Badge>}
              </div>
              {t.target_app && <Badge color="purple">{t.target_app}</Badge>}
            </div>
            <div style={{ marginTop: '1rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', fontSize: '0.9rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>التكوين</span>
                <strong>{t.series_count}S{t.parallel_count}P</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>الخلايا</span>
                <strong>{t.total_cells}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                <span style={{ color: 'var(--text-secondary)' }}><Zap size={12} style={{ display: 'inline' }} /> الفولت</span>
                <strong>{t.nominal_voltage}V</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>السعة</span>
                <strong>{t.capacity_ah}Ah</strong>
              </div>
            </div>
            {t.estimated_cost && (
              <div style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>التكلفة المتوقعة</span>
                <strong style={{ color: 'var(--accent-green)' }}>{Number(t.estimated_cost).toLocaleString()} ج</strong>
              </div>
            )}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
              <Button variant="outline" style={{ flex: 1 }} icon={<Eye size={14} />} onClick={() => viewDetail(t)}>تفاصيل</Button>
              <Button variant="outline" style={{ padding: '0.4rem 0.75rem', color: 'var(--accent-red)' }} icon={<Trash2 size={14} />} onClick={() => deleteTemplate(t)} />
            </div>
          </Card>
        ))}
        {templates.length === 0 && <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد قوالب — أنشئ قالب جديد</div>}
      </div>

      {/* Create Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="إنشاء قالب تصميم جديد" maxWidth="750px">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label">اسم القالب *</label>
              <input className="input-field" value={form.name} onChange={e => setForm(p => ({...p, name: e.target.value}))} placeholder="مثال: باك سكوتر 48V 15Ah" />
            </div>
            <div className="input-group">
              <label className="input-label">نوع الكيمياء *</label>
              <select className="input-field" value={form.chemistry_id} onChange={e => setForm(p => ({...p, chemistry_id: parseInt(e.target.value)}))}>
                <option value={1} disabled>-- اختر --</option>
                {chemistries.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem' }}>
            <div className="input-group"><label className="input-label">عدد التوالي (S) *</label><input type="number" className="input-field" value={form.series_count} onChange={e => setForm(p => ({...p, series_count: e.target.value}))} min="1" placeholder="13" /></div>
            <div className="input-group"><label className="input-label">عدد التوازي (P) *</label><input type="number" className="input-field" value={form.parallel_count} onChange={e => setForm(p => ({...p, parallel_count: e.target.value}))} min="1" placeholder="4" /></div>
            <div className="input-group"><label className="input-label">الفولت الاسمي</label><input type="number" className="input-field" value={form.nominal_voltage} onChange={e => setForm(p => ({...p, nominal_voltage: e.target.value}))} step="any" placeholder="تلقائي" /></div>
            <div className="input-group"><label className="input-label">السعة (Ah)</label><input type="number" className="input-field" value={form.capacity_ah} onChange={e => setForm(p => ({...p, capacity_ah: e.target.value}))} step="any" placeholder="10" /></div>
          </div>
          
          <div className="input-group"><label className="input-label">التطبيق المستهدف</label><input className="input-field" value={form.target_app} onChange={e => setForm(p => ({...p, target_app: e.target.value}))} placeholder="مثال: سكوتر، UPS، طاقة شمسية" /></div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <div className="input-group"><label className="input-label">التكلفة المتوقعة (ج)</label><input type="number" className="input-field" value={form.estimated_cost} onChange={e => setForm(p => ({...p, estimated_cost: e.target.value}))} /></div>
            <div className="input-group"><label className="input-label">السعر المقترح (ج)</label><input type="number" className="input-field" value={form.suggested_price} onChange={e => setForm(p => ({...p, suggested_price: e.target.value}))} /></div>
            <div className="input-group"><label className="input-label">مدة الضمان (شهر)</label><input type="number" className="input-field" value={form.warranty_months} onChange={e => setForm(p => ({...p, warranty_months: e.target.value}))} /></div>
          </div>
          
          <div className="input-group"><label className="input-label">ملاحظات التجميع</label><textarea className="input-field" value={form.assembly_notes} onChange={e => setForm(p => ({...p, assembly_notes: e.target.value}))} rows={2} /></div>
          
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button variant="outline" style={{ flex: 1 }} onClick={() => setShowCreate(false)}>إلغاء</Button>
            <Button variant="primary" style={{ flex: 1 }} onClick={createTemplate} disabled={submitting}>{submitting ? 'جاري الحفظ...' : 'حفظ القالب'}</Button>
          </div>
        </div>
      </Modal>

      {/* Detail Modal */}
      <Modal isOpen={!!detail} onClose={() => { setDetail(null); setDetailData(null); }} title={`قالب: ${detail?.name}`} maxWidth="600px">
        {detailData && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.9rem' }}>
              {[['التكوين', `${detailData.series_count}S${detailData.parallel_count}P`], ['الخلايا', detailData.total_cells], ['الفولت', `${detailData.nominal_voltage}V`], ['السعة', `${detailData.capacity_ah}Ah`]].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{k}</span><strong>{v}</strong>
                </div>
              ))}
            </div>
            {detailData.assembly_notes && <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', fontSize: '0.9rem' }}><strong>ملاحظات التجميع:</strong> {detailData.assembly_notes}</div>}
            {detailData.bom_lines && detailData.bom_lines.length > 0 && (
              <div>
                <h4 style={{ margin: '0 0 0.5rem 0' }}>قائمة المواد (BOM)</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {detailData.bom_lines.map((b, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', fontSize: '0.9rem' }}>
                      <span>{b.item_name}</span>
                      <Badge color={b.item_type === 'cell' ? 'blue' : 'orange'}>{b.quantity} {b.item_type === 'cell' ? 'خلية' : 'وحدة'}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
