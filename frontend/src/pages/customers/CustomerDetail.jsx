import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Table } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import { Phone, MapPin, ArrowRight, MessageSquare, Star, Plus, Loader } from 'lucide-react';
import { customersApi, ordersApi } from '../../api';

export const CustomerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('orders');
  
  const [isLogContactModalOpen, setLogContactModalOpen] = useState(false);
  const [isAddReviewModalOpen, setAddReviewModalOpen] = useState(false);

  const [customer, setCustomer] = useState(null);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Contacts & Feedbacks are not yet implemented in backend, using empty state
  const [contactLogs, setContactLogs] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);

  const [feedbackRating, setFeedbackRating] = useState(5);

  useEffect(() => {
    const loadCustomerData = async () => {
      setLoading(true);
      try {
        const [custData, ordersData, logsData, feedbacksData] = await Promise.all([
          customersApi.get(id),
          ordersApi.list(0, 500, null, id),
          customersApi.getContactLogs(id).catch(() => []),
          customersApi.getFeedbacks(id).catch(() => [])
        ]);
        setCustomer(custData);
        setCustomerOrders(ordersData || []);
        setContactLogs(logsData || []);
        setFeedbacks(feedbacksData || []);
      } catch (err) {
        console.error("Failed to fetch customer data", err);
      } finally {
        setLoading(false);
      }
    };
    loadCustomerData();
  }, [id]);

  const handleAddContactLog = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await customersApi.addContactLog(id, {
        contact_method: fd.get('contact_method'),
        direction: fd.get('direction'),
        summary: fd.get('summary'),
      });
      setLogContactModalOpen(false);
      const logsData = await customersApi.getContactLogs(id);
      setContactLogs(logsData || []);
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء حفظ السجل');
    }
  };

  const handleAddFeedback = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const order_id = parseInt(fd.get('order_id'));
    if (!order_id) {
       alert("يرجى اختيار طلب مرتبط");
       return;
    }
    try {
      await customersApi.addFeedback(id, {
        order_id: order_id,
        rating: feedbackRating,
        comment: fd.get('comment'),
      });
      setAddReviewModalOpen(false);
      const feedbacksData = await customersApi.getFeedbacks(id);
      setFeedbacks(feedbacksData || []);
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء حفظ التقييم');
    }
  };


  const tabs = [
    { id: 'orders', label: 'سجل الطلبات' },
    { id: 'contacts', label: 'سجل التواصل' },
    { id: 'feedback', label: 'التقييمات' },
  ];

  const getStatusBadge = (s) => {
    const map = { testing: { c: 'purple', l: 'قيد الفحص' }, delivered: { c: 'green', l: 'تم التسليم' }, in_progress: { c: 'blue', l: 'قيد العمل' } };
    const m = map[s] || { c: 'gray', l: s };
    return <Badge color={m.c}>{m.l}</Badge>;
  };

  const orderCols = [
    { header: 'رقم التشغيلة', render: (r) => <strong onClick={() => navigate(`/orders/${r.id}`)} style={{ color: 'var(--accent-blue)', cursor: 'pointer' }}>{r.serial_number}</strong> },
    { header: 'النوع', accessor: 'order_type' },
    { header: 'الحالة', render: (r) => getStatusBadge(r.status) },
    { header: 'التاريخ', accessor: 'created_at' },
    { header: 'المبلغ', render: (r) => `${Number(r.selling_price || 0).toLocaleString()} ج` },
  ];

  const contactCols = [
    { header: 'التاريخ', render: (r) => new Date(r.contacted_at).toLocaleDateString('ar-EG') },
    { header: 'الوسيلة', render: (r) => <Badge color="blue">{r.contact_method === 'whatsapp' ? 'واتساب' : r.contact_method === 'call' ? 'مكالمة' : 'زيارة'}</Badge> },
    { header: 'الاتجاه', render: (r) => r.direction === 'inbound' ? <Badge color="green">وارد</Badge> : <Badge color="amber">صادر</Badge> },
    { header: 'الملخص', render: (r) => <span style={{ color: 'var(--text-secondary)' }}>{r.summary}</span> },
  ];

  const tierBadge = (t) => {
    const map = { vip: { c: 'purple', l: 'VIP' }, gold: { c: 'amber', l: 'ذهبي' }, silver: { c: 'blue', l: 'فضي' } };
    const m = map[t] || { c: 'gray', l: t || 'عادي' };
    return <Badge color={m.c}>{m.l}</Badge>;
  };

  if (loading) {
     return <div style={{ padding: '2rem', textAlign: 'center' }}><Loader size={24} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }

  if (!customer) {
     return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>العميل غير موجود</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>{customer.name}</h1>
            {tierBadge(customer.tier)}
            <Badge color="blue">{customer.type}</Badge>
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', color: 'var(--text-secondary)', flexWrap: 'wrap', fontSize: '0.9rem' }}>
            {customer.phone && <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Phone size={14} /> {customer.phone}</span>}
            {customer.address && <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><MapPin size={14} /> {customer.address}</span>}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button variant="outline" icon={<MessageSquare size={16} />} onClick={() => setLogContactModalOpen(true)}>تسجيل تواصل</Button>
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => navigate('/orders/new')}>طلب جديد</Button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
        <Card style={{ textAlign: 'center' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي الطلبات</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{customer.total_orders || customerOrders.length}</div>
        </Card>
        <Card style={{ textAlign: 'center' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>إجمالي الإنفاق</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-green)' }}>{Number(customer.total_spent || 0).toLocaleString()} ج</div>
        </Card>
        {customer.discount_pct > 0 && (
          <Card style={{ textAlign: 'center' }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>الخصم الدائم</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--accent-amber)' }}>{customer.discount_pct}%</div>
          </Card>
        )}
        <Card style={{ textAlign: 'center' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>متوسط التقييم</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}>
            {feedbacks.length > 0 ? (feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length).toFixed(1) : 'N/A'}
            <Star size={16} style={{ color: feedbacks.length > 0 ? 'var(--accent-amber)' : 'var(--text-secondary)' }} fill={feedbacks.length > 0 ? 'var(--accent-amber)' : 'none'} />
          </div>
        </Card>
      </div>

      {/* Notes */}
      {customer.notes && (
        <Card style={{ backgroundColor: 'var(--bg-tertiary)', borderRight: '3px solid var(--accent-blue)' }}>
          <strong style={{ color: 'var(--accent-blue)' }}>ملاحظات:</strong>
          <span style={{ marginRight: '0.5rem', color: 'var(--text-secondary)' }}>{customer.notes}</span>
        </Card>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer',
              fontWeight: '600', fontFamily: 'inherit', fontSize: '0.95rem',
              color: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--text-secondary)',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent',
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'orders' && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Table columns={orderCols} data={customerOrders} />
        </Card>
      )}

      {activeTab === 'contacts' && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Table columns={contactCols} data={contactLogs} />
        </Card>
      )}

      {activeTab === 'feedback' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.25rem' }}>
            <Button variant="outline" icon={<Star size={16} />} onClick={() => setAddReviewModalOpen(true)}>تسجيل رد فعل / تقييم جديد</Button>
          </div>
          {feedbacks.map((f, i) => (
            <Card key={i}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <strong>طلب #{f.order_id}</strong>
                <div style={{ display: 'flex', gap: '0.2rem' }}>
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star key={s} size={16} style={{ color: s <= f.rating ? 'var(--accent-amber)' : 'var(--border)' }} fill={s <= f.rating ? 'var(--accent-amber)' : 'none'} />
                  ))}
                </div>
              </div>
              <p style={{ color: 'var(--text-secondary)', margin: 0 }}>{f.comment || 'بدون تعليق'}</p>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '0.5rem', display: 'block' }}>{new Date(f.created_at).toLocaleDateString('ar-EG')}</span>
            </Card>
          ))}
        </div>
      )}

      {/* --- Modals --- */}
      <Modal isOpen={isLogContactModalOpen} onClose={() => setLogContactModalOpen(false)} title="تسجيل تواصل مع العميل">
        <form onSubmit={handleAddContactLog} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div className="input-group">
              <label className="input-label">وسيلة التواصل</label>
              <select name="contact_method" className="input-field" required>
                <option value="whatsapp">رسالة واتساب</option>
                <option value="call">مكالمة هاتفية</option>
                <option value="visit">زيارة شخصية</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">الاتجاه</label>
              <select name="direction" className="input-field" required>
                <option value="inbound">وارد (من العميل)</option>
                <option value="outbound">صادر (إلى العميل)</option>
              </select>
            </div>
          </div>
          <div className="input-group">
            <label className="input-label">ملخص ما دار في الاتصال</label>
            <textarea name="summary" className="input-field" placeholder="مثال: استفسار عن سعر تغيير بطارية دراجة كهربائية..." rows="3" required></textarea>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setLogContactModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit">تسجيل في السجل</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isAddReviewModalOpen} onClose={() => setAddReviewModalOpen(false)} title="تسجيل تقييم/رد فعل بعد التسليم">
        <form onSubmit={handleAddFeedback} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div align="center">
            <div style={{ display: 'flex', gap: '0.5rem', color: 'var(--accent-orange)', justifyContent: 'center', cursor: 'pointer' }}>
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={32} onClick={() => setFeedbackRating(i + 1)} fill={i < feedbackRating ? 'currentColor' : 'transparent'} />
              ))}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>اضغط لاختيار عدد النجوم ({feedbackRating}/5)</div>
          </div>
          <div className="input-group">
            <label className="input-label">رقم الطلب المرتبط</label>
            <select name="order_id" className="input-field" required>
              <option value="">-- اختر الطلب --</option>
              {customerOrders.map(o => <option key={o.id} value={o.id}>{o.serial_number} ({o.order_type})</option>)}
            </select>
          </div>
          <div className="input-group">
            <label className="input-label">تعليق العميل أو الملاحظة</label>
            <textarea name="comment" className="input-field" placeholder="اكتب تعليق العميل حرفياً إذا أمكن..." rows="3" required></textarea>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setAddReviewModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit">تسجيل التقييم</Button>
          </div>
        </form>
      </Modal>

    </div>
  );
};
