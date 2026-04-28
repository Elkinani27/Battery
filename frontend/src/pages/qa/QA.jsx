import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Table } from '../../components/ui/Table';
import { Loader, FlaskConical, Plus, Battery, Trash2, CheckCircle, XCircle } from 'lucide-react';
import { qaApi } from '../../api';
import { customAlert } from '../../store/modalStore';

const GRADE_COLOR = { A: 'green', B: 'blue', C: 'orange', Reject: 'red' };
const RESULT_MAP = { 'pass': { l: 'ناجح ✅', c: 'green' }, 'fail': { l: 'فاشل ❌', c: 'red' }, 'conditional': { l: 'مشروط ⚠', c: 'orange' } };

export const QA = () => {
  const [tab, setTab] = useState('cell');
  const [cellTests, setCellTests] = useState([]);
  const [packTests, setPackTests] = useState([]);
  const [scrapLogs, setScrapLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // 'cell' | 'pack' | 'scrap'
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [ct, pt, sl] = await Promise.all([
        qaApi.listCellTests().catch(() => []),
        qaApi.listPackTests().catch(() => []),
        qaApi.listScrap().catch(() => []),
      ]);
      setCellTests(ct || []); setPackTests(pt || []); setScrapLogs(sl || []);
    } catch {}
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const submitCellTest = async (e) => {
    e.preventDefault(); setSubmitting(true);
    const fd = new FormData(e.target);
    try {
      await qaApi.createCellTest({
        cell_model_id: parseInt(fd.get('cell_model_id')), total_tested: parseInt(fd.get('total_tested')),
        avg_capacity_mah: parseFloat(fd.get('avg_capacity_mah')) || null,
        avg_ir: parseFloat(fd.get('avg_ir')) || null,
        min_capacity: parseFloat(fd.get('min_capacity')) || null,
        max_capacity: parseFloat(fd.get('max_capacity')) || null,
        grade: fd.get('grade') || null, notes: fd.get('notes') || null,
      });
      customAlert('تم تسجيل فحص الخلايا ✅'); setModal(null); load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const submitPackTest = async (e) => {
    e.preventDefault(); setSubmitting(true);
    const fd = new FormData(e.target);
    try {
      await qaApi.createPackTest({
        order_id: parseInt(fd.get('order_id')), result: fd.get('result'),
        measured_voltage: parseFloat(fd.get('measured_voltage')) || null,
        measured_capacity_ah: parseFloat(fd.get('measured_capacity_ah')) || null,
        max_temp: parseFloat(fd.get('max_temp')) || null,
        bms_ok: fd.get('bms_ok') === 'true', balance_ok: fd.get('balance_ok') === 'true',
        charge_ok: fd.get('charge_ok') === 'true', discharge_ok: fd.get('discharge_ok') === 'true',
        notes: fd.get('notes') || null,
      });
      customAlert('تم تسجيل فحص الباك ✅'); setModal(null); load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const submitScrap = async (e) => {
    e.preventDefault(); setSubmitting(true);
    const fd = new FormData(e.target);
    try {
      await qaApi.createScrap({
        cell_model_id: parseInt(fd.get('cell_model_id')) || null,
        material_id: parseInt(fd.get('material_id')) || null,
        quantity: parseFloat(fd.get('quantity')), reason: fd.get('reason'),
        loss_value: parseFloat(fd.get('loss_value')) || null,
        notes: fd.get('notes') || null,
      });
      customAlert('تم تسجيل الهالك ✅'); setModal(null); load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;

  const tabStyle = (t) => ({ background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer', fontWeight: '600', fontFamily: 'inherit', color: tab === t ? 'var(--accent-blue)' : 'var(--text-secondary)', borderBottom: tab === t ? '2px solid var(--accent-blue)' : '2px solid transparent', display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' });
  const BoolIcon = ({ v }) => v ? <CheckCircle size={16} color="var(--accent-green)" /> : <XCircle size={16} color="var(--accent-red)" />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(135deg, rgba(6,182,212,0.12), var(--bg-secondary))', borderBottom: '4px solid var(--accent-blue)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(6,182,212,0.15)', padding: '0.75rem', borderRadius: '12px' }}><FlaskConical size={28} color="var(--accent-blue)" /></div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>مراقبة الجودة والفحص</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>فحص الخلايا، اختبار الباكات، وسجل الهالك</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setModal(tab === 'cell' ? 'cell' : tab === 'pack' ? 'pack' : 'scrap')}>
            {tab === 'cell' ? 'فحص خلايا' : tab === 'pack' ? 'فحص باك' : 'تسجيل هالك'}
          </Button>
        </div>
      </Card>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-blue)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>فحوصات الخلايا</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{cellTests.length}</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-green)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>اختبارات الباكات</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{packTests.length}</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-red)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>سجلات الهالك</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>{scrapLogs.length}</div>
        </Card>
        <Card style={{ textAlign: 'center', borderBottom: '3px solid var(--accent-orange)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>خسائر الهالك</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>{scrapLogs.reduce((s, l) => s + (l.loss_value || 0), 0).toLocaleString()} ج</div>
        </Card>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
        <button onClick={() => setTab('cell')} style={tabStyle('cell')}><Battery size={18} /> فحص الخلايا</button>
        <button onClick={() => setTab('pack')} style={tabStyle('pack')}><FlaskConical size={18} /> اختبار الباكات</button>
        <button onClick={() => setTab('scrap')} style={tabStyle('scrap')}><Trash2 size={18} /> سجل الهالك</button>
      </div>

      {/* Cell Tests Tab */}
      {tab === 'cell' && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {cellTests.length > 0 ? <Table columns={[
            { header: 'الخلية', render: r => <strong>{r.cell_model_name || `#${r.cell_model_id}`}</strong> },
            { header: 'العدد', render: r => r.total_tested },
            { header: 'متوسط السعة', render: r => r.avg_capacity_mah ? `${r.avg_capacity_mah} mAh` : '—' },
            { header: 'IR', render: r => r.avg_ir ? `${r.avg_ir} mΩ` : '—' },
            { header: 'التقييم', render: r => r.grade ? <Badge color={GRADE_COLOR[r.grade] || 'gray'}>{r.grade}</Badge> : '—' },
            { header: 'التاريخ', render: r => r.tested_at ? new Date(r.tested_at).toLocaleDateString('ar-EG') : '—' },
            { header: 'بواسطة', render: r => <span style={{ color: 'var(--text-secondary)' }}>{r.tested_by_name || '—'}</span> },
          ]} data={cellTests} /> : <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد فحوصات خلايا</div>}
        </Card>
      )}

      {/* Pack Tests Tab */}
      {tab === 'pack' && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {packTests.length > 0 ? <Table columns={[
            { header: 'الطلب', render: r => <strong>#{r.order_id}</strong> },
            { header: 'الفولت', render: r => r.measured_voltage ? `${r.measured_voltage}V` : '—' },
            { header: 'السعة', render: r => r.measured_capacity_ah ? `${r.measured_capacity_ah}Ah` : '—' },
            { header: 'BMS', render: r => <BoolIcon v={r.bms_ok} /> },
            { header: 'توازن', render: r => <BoolIcon v={r.balance_ok} /> },
            { header: 'شحن', render: r => <BoolIcon v={r.charge_ok} /> },
            { header: 'النتيجة', render: r => { const s = RESULT_MAP[r.result] || {}; return <Badge color={s.c || 'gray'}>{s.l || r.result}</Badge>; }},
            { header: 'التاريخ', render: r => r.tested_at ? new Date(r.tested_at).toLocaleDateString('ar-EG') : '—' },
          ]} data={packTests} /> : <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد اختبارات باكات</div>}
        </Card>
      )}

      {/* Scrap Tab */}
      {tab === 'scrap' && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {scrapLogs.length > 0 ? <Table columns={[
            { header: 'الصنف', render: r => <strong>{r.item_name}</strong> },
            { header: 'الكمية', render: r => r.quantity },
            { header: 'السبب', render: r => <Badge color="red">{r.reason}</Badge> },
            { header: 'الخسارة', render: r => r.loss_value ? <strong style={{ color: 'var(--accent-red)' }}>{Number(r.loss_value).toLocaleString()} ج</strong> : '—' },
            { header: 'التاريخ', render: r => r.created_at ? new Date(r.created_at).toLocaleDateString('ar-EG') : '—' },
            { header: 'بواسطة', render: r => <span style={{ color: 'var(--text-secondary)' }}>{r.logged_by_name || '—'}</span> },
          ]} data={scrapLogs} /> : <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد سجلات هالك</div>}
        </Card>
      )}

      {/* Cell Test Modal */}
      <Modal isOpen={modal === 'cell'} onClose={() => setModal(null)} title="تسجيل فحص خلايا" maxWidth="700px">
        <form onSubmit={submitCellTest} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">رقم موديل الخلية *</label><input name="cell_model_id" type="number" className="input-field" required /></div>
          <div className="input-group"><label className="input-label">عدد الخلايا المفحوصة *</label><input name="total_tested" type="number" className="input-field" required min="1" /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="input-group"><label className="input-label">متوسط السعة (mAh)</label><input name="avg_capacity_mah" type="number" className="input-field" step="any" /></div>
            <div className="input-group"><label className="input-label">متوسط IR (mΩ)</label><input name="avg_ir" type="number" className="input-field" step="any" /></div>
            <div className="input-group"><label className="input-label">أقل سعة</label><input name="min_capacity" type="number" className="input-field" step="any" /></div>
            <div className="input-group"><label className="input-label">أعلى سعة</label><input name="max_capacity" type="number" className="input-field" step="any" /></div>
          </div>
          <div className="input-group"><label className="input-label">التقييم</label>
            <select name="grade" className="input-field"><option value="">—</option><option value="A">A (ممتاز)</option><option value="B">B (جيد)</option><option value="C">C (مقبول)</option><option value="Reject">Reject (مرفوض)</option></select>
          </div>
          <div className="input-group"><label className="input-label">ملاحظات</label><input name="notes" className="input-field" /></div>
          <div style={{ display: 'flex', gap: '0.5rem' }}><Button variant="outline" type="button" style={{ flex: 1 }} onClick={() => setModal(null)}>إلغاء</Button><Button variant="primary" type="submit" style={{ flex: 1 }} disabled={submitting}>{submitting ? 'جاري...' : 'تسجيل'}</Button></div>
        </form>
      </Modal>

      {/* Pack Test Modal */}
      <Modal isOpen={modal === 'pack'} onClose={() => setModal(null)} title="تسجيل اختبار باك" maxWidth="700px">
        <form onSubmit={submitPackTest} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">رقم الطلب *</label><input name="order_id" type="number" className="input-field" required /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="input-group"><label className="input-label">الفولت المقاس</label><input name="measured_voltage" type="number" className="input-field" step="any" /></div>
            <div className="input-group"><label className="input-label">السعة (Ah)</label><input name="measured_capacity_ah" type="number" className="input-field" step="any" /></div>
            <div className="input-group"><label className="input-label">أقصى حرارة °C</label><input name="max_temp" type="number" className="input-field" step="any" /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            {[['bms_ok', 'BMS'], ['balance_ok', 'توازن'], ['charge_ok', 'شحن'], ['discharge_ok', 'تفريغ']].map(([n, l]) => (
              <div key={n} className="input-group"><label className="input-label">{l}</label><select name={n} className="input-field"><option value="true">✅ ناجح</option><option value="false">❌ فاشل</option></select></div>
            ))}
          </div>
          <div className="input-group"><label className="input-label">النتيجة *</label><select name="result" className="input-field" required><option value="pass">ناجح</option><option value="fail">فاشل</option><option value="conditional">مشروط</option></select></div>
          <div className="input-group"><label className="input-label">ملاحظات</label><input name="notes" className="input-field" /></div>
          <div style={{ display: 'flex', gap: '0.5rem' }}><Button variant="outline" type="button" style={{ flex: 1 }} onClick={() => setModal(null)}>إلغاء</Button><Button variant="primary" type="submit" style={{ flex: 1 }} disabled={submitting}>{submitting ? 'جاري...' : 'تسجيل'}</Button></div>
        </form>
      </Modal>

      {/* Scrap Modal */}
      <Modal isOpen={modal === 'scrap'} onClose={() => setModal(null)} title="تسجيل هالك" maxWidth="600px">
        <form onSubmit={submitScrap} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">رقم موديل الخلية (اترك فارغ لو مادة)</label><input name="cell_model_id" type="number" className="input-field" /></div>
          <div className="input-group"><label className="input-label">رقم المادة (اترك فارغ لو خلية)</label><input name="material_id" type="number" className="input-field" /></div>
          <div className="input-group"><label className="input-label">الكمية *</label><input name="quantity" type="number" className="input-field" required min="1" step="any" /></div>
          <div className="input-group"><label className="input-label">السبب *</label><input name="reason" className="input-field" required placeholder="مثال: تالفة، خطأ تصنيع" /></div>
          <div className="input-group"><label className="input-label">قيمة الخسارة (ج)</label><input name="loss_value" type="number" className="input-field" min="0" step="any" /></div>
          <div className="input-group"><label className="input-label">ملاحظات</label><input name="notes" className="input-field" /></div>
          <div style={{ display: 'flex', gap: '0.5rem' }}><Button variant="outline" type="button" style={{ flex: 1 }} onClick={() => setModal(null)}>إلغاء</Button><Button variant="primary" type="submit" style={{ flex: 1 }} disabled={submitting}>{submitting ? 'جاري...' : 'تسجيل'}</Button></div>
        </form>
      </Modal>
    </div>
  );
};
