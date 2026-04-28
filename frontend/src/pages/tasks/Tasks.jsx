import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState, useEffect, useMemo } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Table } from '../../components/ui/Table';
import { Plus, CheckCircle, Clock, AlertCircle, Loader, Archive, Search } from 'lucide-react';
import { tasksApi, settingsApi } from '../../api';

export const Tasks = () => {
  const [tasks, setTasks] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddTaskModalOpen, setAddTaskModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeOrders, setActiveOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('active');

  // Archive filters
  const [archiveDateFrom, setArchiveDateFrom] = useState('');
  const [archiveDateTo, setArchiveDateTo] = useState('');
  const [archiveWorkerFilter, setArchiveWorkerFilter] = useState('');
  const [archiveOrderFilter, setArchiveOrderFilter] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const { ordersApi } = await import('../../api');
      const [tasksData, workersData, ordersData] = await Promise.all([
        tasksApi.list().catch(() => []),
        settingsApi.getWorkers().catch(() => []),
        ordersApi.list(0, 500).catch(() => ({ items: [] })),
      ]);
      setTasks(tasksData || []);
      setWorkers(workersData || []);
      
      const orderItems = Array.isArray(ordersData?.items) ? ordersData.items : (Array.isArray(ordersData) ? ordersData : []);
      setActiveOrders(orderItems.filter(o => !['delivered', 'completed', 'cancelled', 'returned'].includes(o.status)));
    } catch { /* fallback */ }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  // Split tasks: recent completed (last 3 days) vs archive
  const threeDaysAgo = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 3);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const activeTasks = useMemo(() => tasks.filter(t => t.status !== 'done'), [tasks]);
  const recentDone = useMemo(() => tasks.filter(t => {
    if (t.status !== 'done') return false;
    const taskDate = new Date(t.updated_at || t.created_at);
    return taskDate >= threeDaysAgo;
  }), [tasks, threeDaysAgo]);
  const archiveDone = useMemo(() => tasks.filter(t => {
    if (t.status !== 'done') return false;
    const taskDate = new Date(t.updated_at || t.created_at);
    return taskDate < threeDaysAgo;
  }), [tasks, threeDaysAgo]);

  // Archive filtering
  const filteredArchive = useMemo(() => {
    let result = archiveDone;
    if (archiveDateFrom) {
      const from = new Date(archiveDateFrom);
      result = result.filter(t => new Date(t.updated_at || t.created_at) >= from);
    }
    if (archiveDateTo) {
      const to = new Date(archiveDateTo);
      to.setHours(23, 59, 59, 999);
      result = result.filter(t => new Date(t.updated_at || t.created_at) <= to);
    }
    if (archiveWorkerFilter) {
      result = result.filter(t => String(t.assigned_to) === archiveWorkerFilter);
    }
    if (archiveOrderFilter) {
      result = result.filter(t => String(t.order_id) === archiveOrderFilter);
    }
    return result;
  }, [archiveDone, archiveDateFrom, archiveDateTo, archiveWorkerFilter, archiveOrderFilter]);

  const filterTasks = (status) => activeTasks.filter(t => t.status === status);

  const getWorkerName = (id) => {
    const w = workers.find(w => w.id === id);
    return w ? w.name : '—';
  };

  const moveTask = async (taskId, newStatus) => {
    try {
      await tasksApi.update(taskId, { status: newStatus });
      loadData();
    } catch (err) { customAlert(err.message); }
  };

  const priorityBadge = (p) => {
    if (p === 'high') return <Badge color="red">عاجل</Badge>;
    if (p === 'medium') return <Badge color="amber">متوسط</Badge>;
    return <Badge color="gray">منخفض</Badge>;
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
        await tasksApi.create({
        title: fd.get('title'),
        description: fd.get('description') || undefined,
        assigned_to: fd.get('assigned_to') ? parseInt(fd.get('assigned_to')) : undefined,
        order_id: fd.get('order_id') ? parseInt(fd.get('order_id')) : undefined,
        priority: fd.get('priority'),
      });
      setAddTaskModalOpen(false);
      loadData();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const TaskCard = ({ task, showActions }) => (
    <div style={{ padding: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: '8px', border: '1px solid var(--border)', opacity: task.status === 'done' ? 0.7 : 1 }}>
      <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', textDecoration: task.status === 'done' ? 'line-through' : 'none', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        {task.title}
        {task.order_id && <Badge color="blue" style={{ fontSize: '0.75rem' }}>طلب #{task.order_id}</Badge>}
      </h3>
      {task.description && <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{task.description}</p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>المسؤول: {getWorkerName(task.assigned_to)}</span>
        {priorityBadge(task.priority)}
      </div>
      {showActions && (
        <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
          {task.status === 'todo' && (
            <Button variant="outline" style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }} onClick={() => moveTask(task.id, 'in_progress')}>ابدأ العمل</Button>
          )}
          {task.status === 'in_progress' && (
            <Button variant="outline" style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', color: 'var(--accent-green)', borderColor: 'var(--accent-green)' }} onClick={() => moveTask(task.id, 'done')}>تم الانتهاء ✓</Button>
          )}
        </div>
      )}
    </div>
  );

  const archiveColumns = [
    { header: 'المهمة', render: (r) => <strong>{r.title}</strong> },
    { header: 'الطلب', render: (r) => r.order_id ? <Badge color="blue">#{r.order_id}</Badge> : '—' },
    { header: 'المسؤول', render: (r) => getWorkerName(r.assigned_to) },
    { header: 'الأولوية', render: (r) => priorityBadge(r.priority) },
    { header: 'تاريخ الإنجاز', render: (r) => new Date(r.updated_at || r.created_at).toLocaleDateString('ar-EG') },
  ];

  const tabs = [
    { id: 'active', label: `اليومية`, icon: <Clock size={16} /> },
    { id: 'archive', label: `أرشيف المهام (${archiveDone.length})`, icon: <Archive size={16} /> },
  ];

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: '0 0 0.25rem 0' }}>إدارة المهام اليومية للمهندسين</h1>
          <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.9rem' }}>توزيع الشغل اليومي ومتابعة التقفيل</p>
        </div>
        <Button variant="primary" icon={<Plus size={18} />} onClick={() => setAddTaskModalOpen(true)}>إضافة مهمة جديدة</Button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer',
              fontWeight: '600', fontFamily: 'inherit', fontSize: '0.95rem',
              color: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--text-secondary)',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent',
              marginBottom: '-0.6rem',
              display: 'flex', alignItems: 'center', gap: '0.5rem'
            }}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* ═══ Active Tab ═══ */}
      {activeTab === 'active' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', alignItems: 'start' }}>
          
          {/* To Do Column */}
          <Card style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)' }}>
            <h2 style={{ fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
               <AlertCircle size={18} color="var(--accent-red)" /> مهام مطلوبة ({filterTasks('todo').length})
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {filterTasks('todo').map(t => <TaskCard key={t.id} task={t} showActions />)}
              {filterTasks('todo').length === 0 && <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', textAlign: 'center' }}>لا توجد مهام معلقة 🎉</p>}
            </div>
          </Card>

          {/* In Progress Column */}
          <Card style={{ backgroundColor: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
            <h2 style={{ fontSize: '1.1rem', color: 'var(--accent-blue)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
               <Clock size={18} /> قيد التنفيذ الآن ({filterTasks('in_progress').length})
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {filterTasks('in_progress').map(t => <TaskCard key={t.id} task={t} showActions />)}
              {filterTasks('in_progress').length === 0 && <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', textAlign: 'center' }}>لا يوجد شغل جاري</p>}
            </div>
          </Card>

          {/* Done Column - Only last 3 days */}
          <Card style={{ backgroundColor: 'rgba(34, 197, 94, 0.05)' }}>
            <h2 style={{ fontSize: '1.1rem', color: 'var(--accent-green)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
               <CheckCircle size={18} /> مكتملة آخر 3 أيام ({recentDone.length})
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {recentDone.map(t => <TaskCard key={t.id} task={t} />)}
              {recentDone.length === 0 && <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', textAlign: 'center' }}>لم تُنجز مهام في آخر 3 أيام</p>}
            </div>
            {archiveDone.length > 0 && (
              <Button variant="outline" style={{ width: '100%', marginTop: '1rem', fontSize: '0.85rem' }} icon={<Archive size={14} />} onClick={() => setActiveTab('archive')}>
                عرض الأرشيف ({archiveDone.length} مهمة)
              </Button>
            )}
          </Card>

        </div>
      )}

      {/* ═══ Archive Tab ═══ */}
      {activeTab === 'archive' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Card style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', padding: '1rem', alignItems: 'flex-end' }}>
            <div className="input-group" style={{ flex: '1', minWidth: '150px' }}>
              <label className="input-label">من تاريخ</label>
              <input type="date" className="input-field" value={archiveDateFrom} onChange={(e) => setArchiveDateFrom(e.target.value)} />
            </div>
            <div className="input-group" style={{ flex: '1', minWidth: '150px' }}>
              <label className="input-label">إلى تاريخ</label>
              <input type="date" className="input-field" value={archiveDateTo} onChange={(e) => setArchiveDateTo(e.target.value)} />
            </div>
            <div className="input-group" style={{ flex: '1', minWidth: '150px' }}>
              <label className="input-label">المسؤول</label>
              <select className="input-field" value={archiveWorkerFilter} onChange={(e) => setArchiveWorkerFilter(e.target.value)}>
                <option value="">الكل</option>
                {workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="input-group" style={{ flex: '1', minWidth: '150px' }}>
              <label className="input-label">رقم الطلب</label>
              <input type="number" className="input-field" placeholder="مثال: 12" value={archiveOrderFilter} onChange={(e) => setArchiveOrderFilter(e.target.value)} />
            </div>
          </Card>

          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {filteredArchive.length > 0 ? (
              <Table columns={archiveColumns} data={filteredArchive} />
            ) : (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد مهام مؤرشفة تطابق الفلاتر المحددة</div>
            )}
          </Card>
        </div>
      )}

      <Modal isOpen={isAddTaskModalOpen} onClose={() => setAddTaskModalOpen(false)} title="إضافة مهمة جديدة للمهندسين">
        <form onSubmit={handleAddTask} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group">
            <label className="input-label">عنوان المهمة</label>
            <input name="title" type="text" className="input-field" placeholder="مثال: فحص خلايا بطارية ليثيوم 48V" required />
          </div>
          <div className="input-group">
            <label className="input-label">وصف (اختياري)</label>
            <textarea name="description" className="input-field" rows="2" placeholder="تفاصيل إضافية عن المهمة..."></textarea>
          </div>
          <div className="input-group">
            <label className="input-label">رقم الطلب (اختياري، للربط بطلب صيانة/تجميع)</label>
            <input name="order_id" type="number" list="active-orders-list" className="input-field" placeholder="ابحث برقم الطلب..." min="1" autoComplete="off" />
            <datalist id="active-orders-list">
               {activeOrders.map(o => (
                 <option key={o.id} value={o.id}>
                    {`طلب #${o.id} - ${o.order_type === 'تجميع جديد' ? 'تجميع' : 'صيانة'}`}
                 </option>
               ))}
            </datalist>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label">تعيين إلى</label>
              <select name="assigned_to" className="input-field">
                <option value="">— متاحة للجميع —</option>
                {workers.map(w => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">الأولوية</label>
              <select name="priority" className="input-field" defaultValue="medium" required>
                <option value="high">مرتفعة (مستعجل)</option>
                <option value="medium">متوسطة</option>
                <option value="low">منخفضة</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setAddTaskModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري الحفظ...' : 'تعيين المهمة'}</Button>
          </div>
        </form>
      </Modal>

    </div>
  );
};

