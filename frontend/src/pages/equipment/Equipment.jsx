import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Table } from '../../components/ui/Table';
import { Loader, Settings, Plus, AlertTriangle } from 'lucide-react';
import { equipmentApi } from '../../api';
import { customAlert } from '../../store/modalStore';

const TYPE_MAP = { maintenance: 'صيانة دورية', repair: 'إصلاح', calibration: 'معايرة', replacement: 'استبدال' };
const TYPE_COLOR = { maintenance: 'blue', repair: 'red', calibration: 'orange', replacement: 'purple' };

export const Equipment = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ equipment_name: '', log_type: 'maintenance', description: '', cost: '', log_date: '', next_due: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = async () => { setLoading(true); try { setLogs(await equipmentApi.list()); } catch {} finally { setLoading(false); } };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.equipment_name) return customAlert('يرجى إدخال اسم المعدة');
    setSubmitting(true);
    try {
      await equipmentApi.create({ ...form, cost: parseFloat(form.cost) || null, log_date: form.log_date || undefined, next_due: form.next_due || undefined });
      customAlert('تم تسجيل السجل بنجاح ✅');
      setShowCreate(false); setForm({ equipment_name: '', log_type: 'maintenance', description: '', cost: '', log_date: '', next_due: '' }); load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;

  // Check for overdue maintenance
  const today = new Date().toISOString().split('T')[0];
  const overdueCount = logs.filter(l => l.next_due && l.next_due < today).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(135deg, rgba(245,158,11,0.12), var(--bg-secondary))', borderBottom: '4px solid var(--accent-orange)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(245,158,11,0.15)', padding: '0.75rem', borderRadius: '12px' }}><Settings size={28} color="var(--accent-orange)" /></div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>سجل صيانة المعدات</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>تتبع صيانة ومعايرة وإصلاح معدات الورشة</p>
          </div>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setShowCreate(true)}>تسجيل صيانة</Button>
      </Card>

      {/* Overdue alert */}
      {overdueCount > 0 && (
        <Card style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid var(--accent-red)' }}>
          <AlertTriangle size={20} color="var(--accent-red)" />
          <span><strong style={{ color: 'var(--accent-red)' }}>{overdueCount} معدة</strong> تحتاج صيانة متأخرة!</span>
        </Card>
      )}

      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-blue)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي السجلات</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{logs.length}</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-red)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي التكاليف</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>{logs.reduce((s, l) => s + (l.cost || 0), 0).toLocaleString()} ج</div>
        </Card>
      </div>

      {/* Table */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {logs.length > 0 ? (
          <Table columns={[
            { header: 'المعدة', render: r => <strong>{r.equipment_name}</strong> },
            { header: 'النوع', render: r => <Badge color={TYPE_COLOR[r.log_type] || 'gray'}>{TYPE_MAP[r.log_type] || r.log_type}</Badge> },
            { header: 'التاريخ', render: r => r.log_date || '—' },
            { header: 'التكلفة', render: r => r.cost ? <span style={{ color: 'var(--accent-red)' }}>{Number(r.cost).toLocaleString()} ج</span> : '—' },
            { header: 'الموعد القادم', render: r => r.next_due ? <Badge color={r.next_due < today ? 'red' : 'green'}>{r.next_due}</Badge> : '—' },
            { header: 'بواسطة', render: r => <span style={{ color: 'var(--text-secondary)' }}>{r.done_by_name || '—'}</span> },
            { header: 'ملاحظات', render: r => <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{r.description || '—'}</span> },
          ]} data={logs} />
        ) : <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد سجلات صيانة</div>}
      </Card>

      {/* Create Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="تسجيل صيانة / إصلاح">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">اسم المعدة *</label><input type="text" className="input-field" value={form.equipment_name} onChange={e => setForm(p => ({...p, equipment_name: e.target.value}))} placeholder="مثال: جهاز لحام نقطي" /></div>
          <div className="input-group"><label className="input-label">نوع العملية</label>
            <select className="input-field" value={form.log_type} onChange={e => setForm(p => ({...p, log_type: e.target.value}))}>
              <option value="maintenance">صيانة دورية</option><option value="repair">إصلاح</option><option value="calibration">معايرة</option><option value="replacement">استبدال</option>
            </select>
          </div>
          <div className="input-group"><label className="input-label">التكلفة (ج)</label><input type="number" className="input-field" value={form.cost} onChange={e => setForm(p => ({...p, cost: e.target.value}))} min="0" /></div>
          <div className="input-group"><label className="input-label">تاريخ العملية</label><input type="date" className="input-field" value={form.log_date} onChange={e => setForm(p => ({...p, log_date: e.target.value}))} /></div>
          <div className="input-group"><label className="input-label">موعد الصيانة القادمة</label><input type="date" className="input-field" value={form.next_due} onChange={e => setForm(p => ({...p, next_due: e.target.value}))} /></div>
          <div className="input-group"><label className="input-label">ملاحظات</label><textarea className="input-field" value={form.description} onChange={e => setForm(p => ({...p, description: e.target.value}))} rows={2} /></div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="outline" style={{ flex: 1 }} onClick={() => setShowCreate(false)}>إلغاء</Button>
            <Button variant="primary" style={{ flex: 1 }} onClick={create} disabled={submitting}>{submitting ? 'جاري...' : 'تسجيل'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
