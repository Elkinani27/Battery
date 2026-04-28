import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Loader, ShieldCheck, Plus, Eye, Search, X, ExternalLink, ChevronDown } from 'lucide-react';
import { warrantyApi, customersApi, ordersApi } from '../../api';
import { customAlert } from '../../store/modalStore';

const STATUS_MAP = {
  open: { label: 'مفتوحة', color: 'blue' },
  inspecting: { label: 'قيد الفحص', color: 'orange' },
  approved: { label: 'مقبولة', color: 'green' },
  rejected: { label: 'مرفوضة', color: 'red' },
  resolved: { label: 'تم الحل', color: 'green' },
};

/* ─────────────────────── Searchable Dropdown ─────────────────────── */
const SearchableSelect = ({ label, placeholder, items, value, onChange, renderItem, renderSelected, disabled, emptyMsg }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const filtered = items.filter(item => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    // search in all string values of the item
    return Object.values(item).some(v => typeof v === 'string' && v.toLowerCase().includes(searchLower)) ||
           (item.id && String(item.id).includes(search));
  });

  return (
    <div className="input-group" ref={ref} style={{ position: 'relative' }}>
      <label className="input-label">{label}</label>
      {value ? (
        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            backgroundColor: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: 'var(--radius-md)', padding: '0.6rem 1rem', cursor: disabled ? 'default' : 'pointer',
            transition: 'all 0.2s',
          }}
          onClick={() => !disabled && setOpen(!open)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: 0 }}>
            {renderSelected(value)}
          </div>
          {!disabled && (
            <button onClick={(e) => { e.stopPropagation(); onChange(null); setSearch(''); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '0.2rem', display: 'flex' }}>
              <X size={16} />
            </button>
          )}
        </div>
      ) : (
        <div
          className="input-field"
          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
          onClick={() => !disabled && setOpen(!open)}
        >
          <span style={{ color: 'var(--text-secondary)', opacity: 0.5 }}>{placeholder}</span>
          <ChevronDown size={16} style={{ color: 'var(--text-secondary)', transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'none' }} />
        </div>
      )}

      {open && (
        <div style={{
          position: 'absolute', top: '100%', right: 0, left: 0, zIndex: 100, marginTop: '4px',
          backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)', boxShadow: '0 12px 28px rgba(0,0,0,0.5)',
          overflow: 'hidden', animation: 'fadeIn 0.15s ease',
        }}>
          {/* Search Input */}
          <div style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', padding: '0 0.75rem' }}>
              <Search size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ابحث..."
                autoFocus
                style={{
                  background: 'none', border: 'none', outline: 'none', color: 'var(--text-primary)',
                  padding: '0.6rem 0', width: '100%', fontFamily: 'inherit', fontSize: '0.9rem',
                }}
              />
              {search && (
                <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '0.2rem', display: 'flex' }}>
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Options */}
          <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
            {filtered.length > 0 ? filtered.map(item => (
              <div
                key={item.id}
                onClick={() => { onChange(item); setOpen(false); setSearch(''); }}
                style={{
                  padding: '0.7rem 1rem', cursor: 'pointer',
                  transition: 'background 0.15s',
                  borderBottom: '1px solid rgba(255,255,255,0.03)',
                }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                {renderItem(item)}
              </div>
            )) : (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                {emptyMsg || 'لا توجد نتائج'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ─────────────────────── Main Component ─────────────────────── */
export const Warranty = () => {
  const navigate = useNavigate();
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [detail, setDetail] = useState(null);
  const [updateForm, setUpdateForm] = useState({});

  // Create form state
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [reportedIssue, setReportedIssue] = useState('');

  // Data for dropdowns
  const [customers, setCustomers] = useState([]);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setClaims(await warrantyApi.list(filter || undefined)); } catch {}
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [filter]);

  // Load customers once when modal opens
  useEffect(() => {
    if (showCreate) {
      customersApi.list(0, 500).then(data => {
        const list = Array.isArray(data) ? data : (data?.items || []);
        setCustomers(list);
      }).catch(() => {});
    }
  }, [showCreate]);

  // Load customer's orders when customer is selected
  useEffect(() => {
    if (selectedCustomer) {
      setLoadingOrders(true);
      setSelectedOrder(null);
      ordersApi.list(0, 200, undefined, selectedCustomer.id).then(data => {
        const list = Array.isArray(data) ? data : (data?.items || []);
        setCustomerOrders(list);
      }).catch(() => setCustomerOrders([]))
        .finally(() => setLoadingOrders(false));
    } else {
      setCustomerOrders([]);
      setSelectedOrder(null);
    }
  }, [selectedCustomer]);

  const resetCreateForm = () => {
    setSelectedCustomer(null);
    setSelectedOrder(null);
    setReportedIssue('');
  };

  const createClaim = async () => {
    if (!selectedOrder || !selectedCustomer || !reportedIssue.trim()) return customAlert('يرجى ملء جميع الحقول');
    setSubmitting(true);
    try {
      await warrantyApi.create({
        order_id: selectedOrder.id,
        customer_id: selectedCustomer.id,
        reported_issue: reportedIssue.trim(),
      });
      customAlert('تم تسجيل شكوى الضمان ✅');
      setShowCreate(false);
      resetCreateForm();
      load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const updateClaim = async () => {
    setSubmitting(true);
    try {
      await warrantyApi.update(detail.id, updateForm);
      customAlert('تم تحديث الشكوى ✅'); setDetail(null); load();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Card style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: 'linear-gradient(135deg, rgba(139,92,246,0.12), var(--bg-secondary))', borderBottom: '4px solid var(--accent-purple)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ backgroundColor: 'rgba(139,92,246,0.15)', padding: '0.75rem', borderRadius: '12px' }}><ShieldCheck size={28} color="var(--accent-purple)" /></div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>نظام الضمان والصيانة</h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>تتبع شكاوى العملاء وطلبات الضمان</p>
          </div>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setShowCreate(true)}>تسجيل شكوى</Button>
      </Card>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {[{ v: '', l: 'الكل' }, { v: 'open', l: 'مفتوحة' }, { v: 'inspecting', l: 'قيد الفحص' }, { v: 'approved', l: 'مقبولة' }, { v: 'resolved', l: 'تم الحل' }].map(f => (
          <button key={f.v} onClick={() => setFilter(f.v)} style={{ padding: '0.4rem 1rem', borderRadius: 'var(--radius-full)', border: '1px solid var(--border)', background: filter === f.v ? 'var(--accent-purple)' : 'var(--bg-secondary)', color: filter === f.v ? 'white' : 'var(--text-primary)', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.85rem' }}>{f.l}</button>
        ))}
      </div>

      {/* Claims */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
        {claims.map(c => (
          <Card key={c.id} style={{ borderRight: '4px solid var(--accent-purple)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h4 style={{ margin: 0 }}>شكوى #{c.id}</h4>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>طلب #{c.order_id} — {c.customer_name || 'عميل'}</div>
              </div>
              <Badge color={(STATUS_MAP[c.status] || {}).color || 'gray'}>{(STATUS_MAP[c.status] || {}).label || c.status}</Badge>
            </div>
            <div style={{ marginTop: '0.75rem', padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', fontSize: '0.9rem' }}>{c.reported_issue}</div>
            {c.diagnosis && <div style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}><strong>التشخيص:</strong> {c.diagnosis}</div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{c.claimed_at ? new Date(c.claimed_at).toLocaleDateString('ar-EG') : ''}</span>
              <Button variant="outline" style={{ padding: '0.25rem 0.75rem' }} icon={<Eye size={14} />} onClick={() => { setDetail(c); setUpdateForm({ status: c.status, diagnosis: c.diagnosis || '', resolution: c.resolution || '', is_covered: c.is_covered, repair_cost: c.repair_cost || 0 }); }}>تفاصيل</Button>
            </div>
          </Card>
        ))}
        {claims.length === 0 && <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد شكاوى ضمان</div>}
      </div>

      {/* ═══════════════ Create Modal ═══════════════ */}
      <Modal isOpen={showCreate} onClose={() => { setShowCreate(false); resetCreateForm(); }} title="تسجيل شكوى ضمان جديدة">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* 1️⃣ Customer Selection */}
          <SearchableSelect
            label="العميل *"
            placeholder="ابحث عن العميل بالاسم أو الرقم..."
            items={customers}
            value={selectedCustomer}
            onChange={(c) => setSelectedCustomer(c)}
            renderItem={(c) => (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{c.name}</div>
                  {c.phone && <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>{c.phone}</div>}
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-tertiary)', padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-full)' }}>#{c.id}</span>
              </div>
            )}
            renderSelected={(c) => (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', width: '100%', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ width: '30px', height: '30px', borderRadius: '50%', backgroundColor: 'rgba(59,130,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem', color: 'var(--accent-blue)', flexShrink: 0 }}>
                    {c.name?.charAt(0)}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{c.name}</div>
                    {c.phone && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{c.phone}</div>}
                  </div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); navigate(`/customers`); }}
                  title="فتح صفحة العميل"
                  style={{
                    background: 'none', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 'var(--radius-md)',
                    cursor: 'pointer', color: 'var(--accent-blue)', padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontFamily: 'inherit',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(59,130,246,0.1)'; }}
                  onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                >
                  <ExternalLink size={12} /> صفحة العميل
                </button>
              </div>
            )}
            emptyMsg="لا يوجد عملاء مسجلين"
          />

          {/* 2️⃣ Order Selection (depends on customer) */}
          {selectedCustomer && (
            loadingOrders ? (
              <div className="input-group">
                <label className="input-label">الطلب *</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.7rem 1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} /> جاري تحميل الطلبات...
                </div>
              </div>
            ) : (
              <SearchableSelect
                label="الطلب *"
                placeholder="ابحث عن الطلب..."
                items={customerOrders}
                value={selectedOrder}
                onChange={(o) => setSelectedOrder(o)}
                renderItem={(o) => (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>طلب #{o.id}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                        {o.description || o.pack_type || '—'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.2rem' }}>
                      <Badge color={(STATUS_MAP[o.status] || { color: 'gray' }).color}>
                        {o.status}
                      </Badge>
                      {o.total_price != null && <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{Number(o.total_price).toLocaleString()} ج</span>}
                    </div>
                  </div>
                )}
                renderSelected={(o) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ backgroundColor: 'rgba(59,130,246,0.12)', padding: '0.2rem 0.6rem', borderRadius: 'var(--radius-full)', fontWeight: 700, fontSize: '0.8rem', color: 'var(--accent-blue)' }}>#{o.id}</span>
                    <span style={{ fontSize: '0.9rem' }}>{o.description || o.pack_type || `طلب #${o.id}`}</span>
                  </div>
                )}
                emptyMsg="لا توجد طلبات لهذا العميل"
              />
            )
          )}

          {!selectedCustomer && (
            <div style={{
              padding: '1rem', borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-tertiary)', border: '1px dashed var(--border)',
              textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.85rem',
            }}>
              اختر العميل أولاً لعرض طلباته
            </div>
          )}

          {/* 3️⃣ Issue Description */}
          <div className="input-group">
            <label className="input-label">وصف المشكلة *</label>
            <textarea
              className="input-field"
              value={reportedIssue}
              onChange={e => setReportedIssue(e.target.value)}
              rows={3}
              placeholder="وصف تفصيلي للمشكلة التي يواجهها العميل..."
            />
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="outline" style={{ flex: 1 }} onClick={() => { setShowCreate(false); resetCreateForm(); }}>إلغاء</Button>
            <Button variant="primary" style={{ flex: 1 }} onClick={createClaim} disabled={submitting || !selectedCustomer || !selectedOrder || !reportedIssue.trim()}>
              {submitting ? 'جاري...' : 'تسجيل الشكوى'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ═══════════════ Detail/Update Modal ═══════════════ */}
      <Modal isOpen={!!detail} onClose={() => setDetail(null)} title={`شكوى ضمان #${detail?.id}`}>
        {detail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>المشكلة المُبلّغ عنها:</div>
              <div style={{ marginTop: '0.25rem' }}>{detail.reported_issue}</div>
            </div>
            <div className="input-group"><label className="input-label">الحالة</label>
              <select className="input-field" value={updateForm.status} onChange={e => setUpdateForm(p => ({...p, status: e.target.value}))}>
                <option value="open">مفتوحة</option><option value="inspecting">قيد الفحص</option><option value="approved">مقبولة (مشمولة بالضمان)</option><option value="rejected">مرفوضة</option><option value="resolved">تم الحل</option>
              </select>
            </div>
            <div className="input-group"><label className="input-label">التشخيص</label><textarea className="input-field" value={updateForm.diagnosis} onChange={e => setUpdateForm(p => ({...p, diagnosis: e.target.value}))} rows={2} /></div>
            <div className="input-group"><label className="input-label">الحل / الإجراء</label><textarea className="input-field" value={updateForm.resolution} onChange={e => setUpdateForm(p => ({...p, resolution: e.target.value}))} rows={2} /></div>
            <div className="input-group"><label className="input-label">تكلفة الإصلاح (ج)</label><input type="number" className="input-field" value={updateForm.repair_cost} onChange={e => setUpdateForm(p => ({...p, repair_cost: parseFloat(e.target.value) || 0}))} min="0" /></div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button variant="outline" style={{ flex: 1 }} onClick={() => setDetail(null)}>إلغاء</Button>
              <Button variant="primary" style={{ flex: 1 }} onClick={updateClaim} disabled={submitting}>{submitting ? 'جاري...' : 'حفظ التحديث'}</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
