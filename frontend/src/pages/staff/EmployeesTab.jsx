import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Trash2, Edit3, X, UserPlus, Plus, KeyRound, Shield } from 'lucide-react';
import { settingsApi } from '../../api';
import { customAlert, customConfirm } from '../../store/modalStore';

const SYSTEM_ROLE_MAP = { admin: 'مدير', sales: 'مبيعات', technician: 'فني' };

const IconBtn = ({ icon, onClick, title, hoverBg, hoverColor }) => (
  <button onClick={onClick} title={title} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '0.4rem', borderRadius: 'var(--radius-md)', transition: 'all 0.2s' }} onMouseEnter={e => { if(hoverBg) e.currentTarget.style.backgroundColor = hoverBg; if(hoverColor) e.currentTarget.style.color = hoverColor; }} onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}>
    {icon}
  </button>
);

export const EmployeesTab = ({ employees, availableRoles, setAvailableRoles, refreshData }) => {
  const [newRoleInput, setNewRoleInput] = useState('');
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [empForm, setEmpForm] = useState({ name: '', username: '', pin_code: '', system_role: 'technician', base_salary: 0 });
  const [submitting, setSubmitting] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPin, setNewPin] = useState('');

  const activeEmployees = employees.filter(e => e.is_active !== false);

  const handleAddRole = async () => {
    if (newRoleInput && !availableRoles.includes(newRoleInput)) {
      const newRoles = [...availableRoles, newRoleInput];
      setAvailableRoles(newRoles);
      setNewRoleInput('');
      try { await settingsApi.updateAppSetting('worker_roles', JSON.stringify(newRoles)); } catch(e) {}
    }
  };

  const handleRemoveRole = async (role) => {
    const newRoles = availableRoles.filter(r => r !== role);
    setAvailableRoles(newRoles);
    try { await settingsApi.updateAppSetting('worker_roles', JSON.stringify(newRoles)); } catch(e) {}
  };

  const openCreateModal = () => {
    setEditingEmp(null);
    setEmpForm({ name: '', username: '', pin_code: '', system_role: 'technician', base_salary: 0 });
    setShowEmpModal(true);
  };

  const openEditModal = (emp) => {
    setEditingEmp(emp);
    setEmpForm({ name: emp.name, username: emp.username || '', pin_code: '', system_role: emp.role, base_salary: emp.base_salary || 0 });
    setShowEmpModal(true);
  };

  const saveEmployee = async () => {
    if (!empForm.name) return customAlert('يرجى إدخال اسم الموظف');
    setSubmitting(true);
    try {
      if (editingEmp) {
        await settingsApi.updateWorker(editingEmp.id, { name: empForm.name, role: empForm.system_role, base_salary: parseFloat(empForm.base_salary) || 0 });
        customAlert('تم تحديث بيانات الموظف بنجاح ✅');
      } else {
        if (!empForm.username) return customAlert('يرجى إدخال اسم المستخدم للدخول');
        if (!empForm.pin_code || empForm.pin_code.length < 4) return customAlert('يرجى إدخال رمز PIN لا يقل عن 4 أحرف');
        await settingsApi.createWorker({ name: empForm.name, username: empForm.username, pin_code: empForm.pin_code, role: empForm.system_role, base_salary: parseFloat(empForm.base_salary) || 0 });
        customAlert('تم إنشاء حساب الموظف بنجاح ✅');
      }
      setShowEmpModal(false);
      refreshData();
    } catch (err) { customAlert(err.message || 'حدث خطأ أثناء الحفظ'); }
    finally { setSubmitting(false); }
  };

  const handleDelete = (emp) => {
    customConfirm(`هل أنت متأكد من تعطيل حساب (${emp.name})؟`, async () => {
      try { await settingsApi.deleteWorker(emp.id); customAlert(`تم تعطيل حساب ${emp.name}`); refreshData(); }
      catch (err) { customAlert(err.message); }
    });
  };

  const handleResetPassword = async () => {
    if (!newPin || newPin.length < 4) return customAlert('يرجى إدخال رمز PIN لا يقل عن 4 أحرف');
    setSubmitting(true);
    try { await settingsApi.resetPassword(resetTarget.id, newPin); customAlert('تم تغيير كلمة المرور ✅'); setResetTarget(null); setNewPin(''); }
    catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
      {/* Header + Add Button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="primary" icon={<UserPlus size={16} />} onClick={openCreateModal}>إضافة موظف جديد</Button>
      </div>

      {/* إدارة المسميات الوظيفية */}
      <Card style={{ padding: '1.25rem' }}>
        <h3 style={{ fontSize: '1rem', margin: '0 0 0.75rem 0' }}>إدارة المسميات الوظيفية</h3>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          {availableRoles.map(role => (
            <div key={role} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border)', padding: '0.3rem 0.6rem', borderRadius: 'var(--radius-full)', fontSize: '0.85rem' }}>
              {role}
              <button onClick={() => handleRemoveRole(role)} style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer', padding: 0, display: 'flex' }}><X size={14} /></button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', maxWidth: '400px' }}>
          <input value={newRoleInput} onChange={e => setNewRoleInput(e.target.value)} placeholder="مسمى وظيفي جديد..." className="input-field" onKeyDown={e => e.key === 'Enter' && handleAddRole()} />
          <Button variant="primary" onClick={handleAddRole} icon={<Plus size={16} />}>إضافة</Button>
        </div>
      </Card>

      {/* Employee Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
        {activeEmployees.map(emp => (
          <Card key={emp.id} style={{ borderTop: '3px solid var(--accent-blue)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem' }}>{emp.name}</h3>
                <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                  <Badge color="blue">{SYSTEM_ROLE_MAP[emp.role] || emp.role}</Badge>
                  {emp.partner_id && <Badge color="purple">شريك</Badge>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', padding: '0.15rem' }}>
                <IconBtn icon={<Edit3 size={16} />} title="تعديل" onClick={() => openEditModal(emp)} hoverBg="var(--bg-secondary)" hoverColor="var(--accent-blue)" />
                <IconBtn icon={<KeyRound size={16} />} title="كلمة المرور" onClick={() => { setResetTarget(emp); setNewPin(''); }} hoverBg="rgba(245,158,11,0.15)" hoverColor="var(--accent-orange)" />
                <IconBtn icon={<Trash2 size={16} />} title="تعطيل" onClick={() => handleDelete(emp)} hoverBg="rgba(239,68,68,0.15)" hoverColor="var(--accent-red)" />
              </div>
            </div>
            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', fontSize: '0.9rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>اسم المستخدم</span>
                <strong style={{ direction: 'ltr', fontFamily: 'monospace', color: 'var(--accent-blue)' }}>{emp.username}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', fontSize: '0.9rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>الراتب الأساسي</span>
                <strong style={{ color: 'var(--accent-green)' }}>{(emp.base_salary || 0).toLocaleString()} ج</strong>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Create/Edit Modal */}
      <Modal isOpen={showEmpModal} onClose={() => setShowEmpModal(false)} title={editingEmp ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">الاسم الكامل</label><input type="text" className="input-field" placeholder="مثال: م. أحمد" value={empForm.name} onChange={e => setEmpForm(p => ({...p, name: e.target.value}))} /></div>
          {!editingEmp && (<>
            <div className="input-group"><label className="input-label">اسم المستخدم (للدخول)</label><input type="text" className="input-field" placeholder="مثال: ahmed" value={empForm.username} onChange={e => setEmpForm(p => ({...p, username: e.target.value}))} style={{ direction: 'ltr', textAlign: 'left' }} /></div>
            <div className="input-group"><label className="input-label">رمز الدخول (PIN)</label><input type="password" className="input-field" placeholder="4 أرقام على الأقل" value={empForm.pin_code} onChange={e => setEmpForm(p => ({...p, pin_code: e.target.value}))} style={{ direction: 'ltr', textAlign: 'center', letterSpacing: '4px', fontSize: '1.25rem' }} /></div>
          </>)}
          <div className="input-group"><label className="input-label">صلاحيات النظام</label>
            <select className="input-field" value={empForm.system_role} onChange={e => setEmpForm(p => ({...p, system_role: e.target.value}))}>
              <option value="technician">فني — صلاحيات محدودة</option><option value="sales">مبيعات — صلاحيات متوسطة</option><option value="admin">مدير — صلاحيات كاملة</option>
            </select>
          </div>
          <div className="input-group"><label className="input-label">الراتب الأساسي الشهري (ج)</label><input type="number" className="input-field" placeholder="4000" value={empForm.base_salary} onChange={e => setEmpForm(p => ({...p, base_salary: e.target.value}))} min="0" step="100" /></div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button variant="outline" style={{ flex: 1 }} onClick={() => setShowEmpModal(false)}>إلغاء</Button>
            <Button variant="primary" style={{ flex: 1 }} onClick={saveEmployee} disabled={!empForm.name || submitting}>{submitting ? 'جاري...' : editingEmp ? 'حفظ' : 'إنشاء'}</Button>
          </div>
        </div>
      </Modal>

      {/* Password Reset Modal */}
      <Modal isOpen={!!resetTarget} onClose={() => setResetTarget(null)} title={`تغيير كلمة مرور: ${resetTarget?.name}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ padding: '0.75rem', backgroundColor: 'rgba(245,158,11,0.1)', borderRadius: 'var(--radius-md)', border: '1px solid var(--accent-orange)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
            <Shield size={18} color="var(--accent-orange)" /><span>سيتم تغيير رمز الدخول فوراً</span>
          </div>
          <div className="input-group"><label className="input-label">رمز الدخول الجديد</label><input type="password" className="input-field" placeholder="4 أرقام على الأقل" value={newPin} onChange={e => setNewPin(e.target.value)} style={{ direction: 'ltr', textAlign: 'center', letterSpacing: '8px', fontSize: '1.5rem' }} autoFocus /></div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="outline" style={{ flex: 1 }} onClick={() => setResetTarget(null)}>إلغاء</Button>
            <Button variant="primary" style={{ flex: 1 }} onClick={handleResetPassword} disabled={submitting}>{submitting ? 'جاري...' : 'تأكيد'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
