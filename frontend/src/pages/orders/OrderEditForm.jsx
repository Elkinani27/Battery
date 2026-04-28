import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { User, ClipboardList, PenTool, Battery, Loader } from 'lucide-react';
import { ordersApi, settingsApi } from '../../api';
import { customAlert } from '../../store/modalStore';

export const OrderEditForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  
  // Workers for assignment
  const [workers, setWorkers] = useState([]);

  // Editable states
  const [priority, setPriority] = useState('normal');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [laborCost, setLaborCost] = useState('');
  const [notes, setNotes] = useState('');
  const [hiddenNotes, setHiddenNotes] = useState('');

  useEffect(() => {
    Promise.all([
      ordersApi.get(id),
      settingsApi.getWorkers()
    ]).then(([orderData, workersData]) => {
      setOrder(orderData);
      setWorkers(workersData || []);
      
      // Populate form
      setPriority(orderData.priority || 'normal');
      setAssignedTo(orderData.assigned_to ? String(orderData.assigned_to) : '');
      setDueDate(orderData.due_date ? orderData.due_date.substring(0, 10) : '');
      setSellingPrice(orderData.selling_price || 0);
      setLaborCost(orderData.labor_cost || 0);
      
      const rawNotes = orderData.notes || '';
      const metaRegex = /\[(?:CELL|PROFIT|MAXAMP|DRAW):[^\]]+\]/g;
      const matches = rawNotes.match(metaRegex) || [];
      setHiddenNotes(matches.join(' '));
      setNotes(rawNotes.replace(metaRegex, '').trim());
      
      setLoading(false);
    }).catch(err => {
      customAlert('خطأ في تحميل بيانات الطلب');
      navigate('/orders');
    });
  }, [id, navigate]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const finalNotes = [notes.trim(), hiddenNotes].filter(Boolean).join(' ');

      const updateData = {
        priority,
        assigned_to: assignedTo ? parseInt(assignedTo) : undefined,
        due_date: dueDate || null,
        selling_price: parseFloat(sellingPrice) || 0,
        labor_cost: parseFloat(laborCost) || 0,
        notes: finalNotes || null
      };

      await ordersApi.update(id, updateData);
      customAlert('تم تحديث الطلب بنجاح ✅');
      navigate(`/orders/${id}`);
    } catch (err) {
      customAlert(err.message || 'حدث خطأ أثناء تعديل الطلب');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
        <Loader className="spin" size={32} />
      </div>
    );
  }

  // Formatting helpers
  const isAssembly = order.order_type === 'assembly';
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '800px', margin: '0 auto' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
          تعديل الطلب <span style={{ color: 'var(--accent-blue)' }}>{order.serial_number || `#${order.id}`}</span>
        </h1>
        <Button variant="outline" onClick={() => navigate(`/orders/${id}`)}>إلغاء والتراجع</Button>
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        
        {/* Read-Only Info Card */}
        <Card>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ClipboardList size={18} /> بيانات أساسية (غير قابلة للتعديل هنا)
          </h2>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div style={{
              backgroundColor: 'var(--bg-secondary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)'
            }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>نوع الطلب</div>
              <div style={{ fontWeight: '600' }}>
                {isAssembly ? 'تجميع بطارية جديدة' : (order.order_type === 'repair' ? 'صيانة بطارية' : 'مشروع مخصص')}
              </div>
            </div>

            <div style={{
              backgroundColor: 'var(--bg-secondary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)'
            }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>حالة الطلب الحالية</div>
              <Badge color="blue">{order.status}</Badge>
            </div>

            {isAssembly && (
              <div style={{
                backgroundColor: 'var(--bg-secondary)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)'
              }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>إعدادات الحزمة (S×P)</div>
                <div style={{ fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Battery size={16} /> 
                  {order.pack_config || `${order.series_count || '?'}S${order.parallel_count || '?'}P`} 
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', background: 'var(--bg-tertiary)', padding: '2px 6px', borderRadius: '4px' }}>
                    {order.chemistry_used}
                  </span>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Editable Fields Card */}
        <Card>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <PenTool size={18} /> التعديلات
          </h2>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' }}>
            
            {/* Row 1 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <User size={16} /> الفني المسؤول
              </label>
              <select 
                className="input" 
                value={assignedTo} 
                onChange={e => setAssignedTo(e.target.value)}
                required
              >
                <option value="">-- اختر الفني --</option>
                {workers.filter(w => w.is_active).map(w => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '500' }}>سعر البيع الاجمالي (ج)</label>
              <Input 
                type="number" 
                min="0" 
                step="0.01" 
                value={sellingPrice} 
                onChange={e => setSellingPrice(e.target.value)} 
                required 
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '500' }}>تكلفة العمالة المقدرة (ج)</label>
              <Input 
                type="number" 
                min="0" 
                step="0.01" 
                value={laborCost} 
                onChange={e => setLaborCost(e.target.value)} 
              />
            </div>

            {/* Row 2 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '500' }}>الأولوية</label>
              <select 
                className="input" 
                value={priority} 
                onChange={e => setPriority(e.target.value)}
              >
                <option value="urgent">🔴 عاجل</option>
                <option value="normal">🟡 عادي</option>
                <option value="low">🟢 منخفض</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '500' }}>موعد التسليم المتوقع</label>
              <Input 
                type="date" 
                value={dueDate} 
                onChange={e => setDueDate(e.target.value)} 
              />
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '500' }}>ملاحظات للورشة (اختياري)</label>
              <Input 
                as="textarea"
                rows={3}
                placeholder="أي تعليمات إضافية للفنيين..."
                value={notes} 
                onChange={e => setNotes(e.target.value)} 
              />
            </div>

          </div>
        </Card>

        {/* Action button */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
          <Button 
            type="submit" 
            variant="primary" 
            size="lg" 
            disabled={submitting}
          >
            {submitting ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </Button>
        </div>

      </form>
    </div>
  );
};
