import { customAlert, customConfirm } from '../../store/modalStore';
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Table } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import { Settings as SettingsIcon, Users, AlertTriangle, Plus, Loader, X } from 'lucide-react';
import { settingsApi, financeApi } from '../../api';

const DynamicListManager = ({ title, settingKey, currentVal, defaultValues, onSave, onBeforeRemove }) => {
  const [items, setItems] = useState(() => {
    try { 
      const parsed = JSON.parse(currentVal); 
      return parsed && parsed.length > 0 ? parsed : defaultValues;
    } catch { 
      return currentVal ? currentVal.split(',') : defaultValues; 
    }
  });
  const [newItem, setNewItem] = useState('');

  const add = () => {
    if (newItem.trim() && !items.includes(newItem.trim())) {
      const v = [...items, newItem.trim()];
      setItems(v);
      setNewItem('');
      onSave(JSON.stringify(v));
    }
  };

  const remove = async (idx) => {
    const item = items[idx];
    if (onBeforeRemove) {
       const canRemove = await onBeforeRemove(settingKey, item);
       if (!canRemove) return;
    }
    customConfirm(`تنبيه: هل أنت متأكد من حذف القيمة "${item}"؟\n\nإذا كانت هذه القيمة مستخدمة سابقاً (كخزينة، تصنيف، إلخ)، فحذفها سيؤدي لاختفائها من الشاشات وقد يسبب خللاً في عرض الحسابات السابقة.\nيُفضل عدم الحذف إلا إذا كنت متأكداً أنها غير مستخدمة.`, () => {
      const v = items.filter((_, i) => i !== idx);
      setItems(v);
      onSave(JSON.stringify(v));
    });
  };

  return (
    <Card style={{ marginBottom: '1.5rem', borderLeft: '4px solid var(--accent-purple)' }}>
      <h3 style={{ margin: '0 0 1rem 0' }}>{title}</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
        {items.map((item, idx) => (
          <span key={idx} style={{ padding: '0.4rem 0.8rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: '999px', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', border: '1px solid var(--border)' }}>
            {item}
            <button onClick={() => remove(idx)} style={{ background: 'none', border: 'none', color: 'var(--accent-red)', cursor: 'pointer', padding: 0, display: 'flex' }}><X size={14}/></button>
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', maxWidth: '400px' }}>
        <input type="text" className="input-field" placeholder="إضافة عنصر جديد..." value={newItem} onChange={e => setNewItem(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} style={{ flex: 1 }} />
        <Button variant="outline" onClick={add}>إضافة</Button>
      </div>
    </Card>
  );
};

export const Settings = () => {
  const [activeTab, setActiveTab] = useState('workers');
  const [editingUserPass, setEditingUserPass] = useState(null);
  const [isAddRoleModalOpen, setAddRoleModalOpen] = useState(false);
  const [isAddUserModalOpen, setAddUserModalOpen] = useState(false);
  const [isAddPresetModalOpen, setAddPresetModalOpen] = useState(false);
  const [isAddPointModalOpen, setAddPointModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [workersData, setWorkersData] = useState([]);
  const [appSettingsData, setAppSettingsData] = useState([]);
  const [repairPresetsData, setRepairPresetsData] = useState([]);
  const [pointsCatalogData, setPointsCatalogData] = useState([]);
  const [partnersData, setPartnersData] = useState([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [workers, appSettings, presets, pointsCat, partnersRes] = await Promise.all([
        settingsApi.getWorkers().catch(() => []),
        settingsApi.getAppSettings().catch(() => []),
        settingsApi.getRepairPresets().catch(() => []),
        import('../../api').then(m => m.pointsApi.getCatalog()).catch(() => []),
        import('../../api').then(m => m.financeApi.getPartners()).catch(() => []),
      ]);
      setWorkersData(workers || []);
      setAppSettingsData(appSettings || []);
      setRepairPresetsData(presets || []);
      setPointsCatalogData(pointsCat || []);
      setPartnersData(partnersRes || []);
    } catch { /* fallback */ }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const tabs = [
    { id: 'workers', label: 'حسابات الدخول للنظام (Users)', icon: <Users size={18} /> },
    { id: 'app', label: 'إعدادات النظام', icon: <SettingsIcon size={18} /> },
    { id: 'repair', label: 'قوالب الأعطال', icon: <AlertTriangle size={18} /> },
    { id: 'points', label: 'كتالوج النقاط', icon: <Plus size={18} /> },
  ];

  /* --- Workers Tab --- */
  const workerColumns = [
    { header: 'اسم المستخدم للبرنامج', render: (r) => <strong>{r.name}</strong> },
    { header: 'Login Username', accessor: 'username' },
    { header: 'صلاحيات البرنامج', render: (r) => {
      const map = { admin: { l: 'Admin (كل الشاشات)', c: 'purple' }, technician: { l: 'فني (شاشة الصيانة)', c: 'blue' }, sales: { l: 'مبيعات (المبيعات فقط)', c: 'amber' } };
      const m = map[r.role] || { l: r.role, c: 'gray' };
      return <Badge color={m.c}>{m.l}</Badge>;
    }},
    { header: 'حالة الحساب', render: (r) => r.is_active ? <Badge color="green">مسموح بالدخول</Badge> : <Badge color="red">محظور</Badge> },
    { header: 'إجراءات', render: (r) => <Button variant="outline" style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }} onClick={() => setEditingUserPass(r)}>إعادة تعيين كلمة السر</Button> },
  ];

  /* --- Repair Presets Tab --- */
  const repairColumns = [
    { header: 'اسم العطل', render: (r) => <strong>{r.name}</strong> },
    { header: 'السبب الشائع', accessor: 'common_cause' },
    { header: 'طريقة الإصلاح', accessor: 'typical_fix' },
    { header: 'التكلفة التقديرية', render: (r) => `${r.estimated_cost || 0} ج` },
    { header: 'ساعات العمل', render: (r) => `${r.estimated_hours || 0} ساعة` },
    { header: 'الحالة', render: (r) => r.is_active ? <Badge color="green">مفعل</Badge> : <Badge color="red">معطل</Badge> },
  ];

  const handleAddWorker = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      const partnerId = fd.get('partner_id');
      await settingsApi.createWorker({
        name: fd.get('name'),
        username: fd.get('username'),
        pin_code: fd.get('pin_code'),
        role: fd.get('role'),
        base_salary: parseFloat(fd.get('base_salary')) || 0,
        partner_id: partnerId ? parseInt(partnerId, 10) : null,
      });
      setAddUserModalOpen(false);
      loadData();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      await settingsApi.resetPassword(editingUserPass.id, fd.get('new_pin'));
      setEditingUserPass(null);
      customAlert('تم تغيير كلمة المرور بنجاح.');
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  const handleSaveSetting = async (key, value) => {
    try {
      await settingsApi.updateAppSetting(key, value);
      customAlert('تم حفظ الإعداد بنجاح!');
    } catch (err) { customAlert(err.message); }
  };

  const handleBeforeRemove = async (settingKey, item) => {
    if (settingKey === 'payment_methods') {
      try {
        const financeData = await financeApi.getDailyCashToday();
        if (financeData && financeData.methods && financeData.methods[item]) {
           const expected = Number(financeData.methods[item].expected) || 0;
           if (expected !== 0) {
              customAlert(`غير مسموح بحذف "${item}" لأن الخزينة تحتوي على رصيد متبقي (${expected.toLocaleString()} ج).\nقم بتصفية رصيد الخزينة إلى 0 أولاً لتتمكن من حذفها.`);
              return false;
           }
        }
      } catch (err) {
        console.error('Failed to validate drawer balance', err);
      }
    }
    return true;
  };

  const handleAddPreset = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    setSubmitting(true);
    try {
      await settingsApi.createRepairPreset({
        name: fd.get('name'),
        common_cause: fd.get('cause'),
        typical_fix: fd.get('fix'),
        estimated_cost: parseFloat(fd.get('cost')) || 0,
        estimated_hours: parseFloat(fd.get('hours')) || 0,
      });
      setAddPresetModalOpen(false);
      loadData();
    } catch (err) { customAlert(err.message); }
    finally { setSubmitting(false); }
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}><Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} /></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>الإعدادات التقنية</h1>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', overflowX: 'auto' }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            style={{ background: 'none', border: 'none', padding: '0.6rem 1.25rem', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'inherit', color: activeTab === tab.id ? 'var(--accent-blue)' : 'var(--text-secondary)', borderBottom: activeTab === tab.id ? '2px solid var(--accent-blue)' : '2px solid transparent', whiteSpace: 'nowrap', fontSize: '0.95rem' }}
          >{tab.icon}{tab.label}</button>
        ))}
      </div>

      {/* --- Workers Tab --- */}
      {activeTab === 'workers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '1rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
               <h3 style={{ margin: 0 }}>إدارة حسابات مستخدمي البرنامج (Logins)</h3>
               <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAddUserModalOpen(true)}>إنشاء حساب دخول جديد</Button>
            </div>
            {workersData.length > 0 ? <Table columns={workerColumns} data={workersData} /> : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا يوجد مستخدمين مسجلين</div>}
          </Card>
        </div>
      )}

      {/* --- App Settings Tab --- */}
      {activeTab === 'app' && (
        <>
          {/* Render All Dynamic Configuration Lists */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <DynamicListManager 
              title="تصنيفات المصروفات" 
              settingKey="expense_categories"
              currentVal={appSettingsData.find(s => s.key === 'expense_categories')?.value} 
              defaultValues={['تشغيل', 'نقل وشحن', 'ضيافة ونثريات', 'أدوات ومعدات', 'أخرى']} 
              onSave={(v) => handleSaveSetting('expense_categories', v, true)} 
              onBeforeRemove={handleBeforeRemove}
            />
            <DynamicListManager 
              title="طرق دفع العملاء والمصروفات" 
              settingKey="payment_methods"
              currentVal={appSettingsData.find(s => s.key === 'payment_methods')?.value} 
              defaultValues={['كاش', 'فودافون كاش', 'إنستاباي', 'تحويل بنكي']} 
              onSave={(v) => handleSaveSetting('payment_methods', v, true)} 
              onBeforeRemove={handleBeforeRemove}
            />
            <DynamicListManager 
              title="فئات العملاء (Tiers)" 
              settingKey="customer_tiers"
              currentVal={appSettingsData.find(s => s.key === 'customer_tiers')?.value} 
              defaultValues={['عادي', 'VIP', 'جملة', 'موثوق']} 
              onSave={(v) => handleSaveSetting('customer_tiers', v, true)} 
              onBeforeRemove={handleBeforeRemove}
            />
            <DynamicListManager 
              title="مصادر معرفة العملاء بيك (Sources)" 
              settingKey="customer_sources"
              currentVal={appSettingsData.find(s => s.key === 'customer_sources')?.value} 
              defaultValues={['فيسبوك', 'انستجرام', 'تيك توك', 'زيارة مباشرة', 'ترشيح']} 
              onSave={(v) => handleSaveSetting('customer_sources', v, true)} 
              onBeforeRemove={handleBeforeRemove}
            />
            <DynamicListManager 
              title="أنواع الصيانة والخدمات" 
              currentVal={appSettingsData.find(s => s.key === 'order_types')?.value} 
              defaultValues={['تجميع جديد', 'صيانة', 'فحص شامل', 'تعديل']} 
              onSave={(v) => handleSaveSetting('order_types', v, true)} 
            />
            <DynamicListManager 
              title="طرق تسليم الطلبات" 
              currentVal={appSettingsData.find(s => s.key === 'delivery_methods')?.value} 
              defaultValues={['استلام من المقر', 'شحن شركة', 'مندوب خاص']} 
              onSave={(v) => handleSaveSetting('delivery_methods', v, true)} 
            />
            <DynamicListManager 
              title="أسباب إتلاف الخلايا (Scrap Reasons)" 
              currentVal={appSettingsData.find(s => s.key === 'scrap_reasons')?.value} 
              defaultValues={['مقاومة داخلية عالية', 'تسريب سائل', 'فولت زيرو', 'سعة ضعيفة']} 
              onSave={(v) => handleSaveSetting('scrap_reasons', v, true)} 
            />
            <DynamicListManager 
              title="أنواع الموردين" 
              currentVal={appSettingsData.find(s => s.key === 'supplier_types')?.value} 
              defaultValues={['محلي', 'مستورد', 'أونلاين']} 
              onSave={(v) => handleSaveSetting('supplier_types', v, true)} 
            />
            <DynamicListManager 
              title="المهام الفنية (Tasks)" 
              currentVal={appSettingsData.find(s => s.key === 'task_types')?.value} 
              defaultValues={['فرز', 'لحام', 'تغليف', 'تجميع', 'صيانة بمقابل']} 
              onSave={(v) => handleSaveSetting('task_types', v, true)} 
            />
          </div>

          <Card style={{ maxWidth: '600px' }}>
            <h3 style={{ margin: '0 0 1rem 0' }}>إعدادات النظام العامة</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {appSettingsData.filter(s => !['expense_categories', 'payment_methods', 'customer_tiers', 'customer_sources', 'order_types', 'delivery_methods', 'scrap_reasons', 'supplier_types', 'task_types'].includes(s.key)).length > 0 ? (
                appSettingsData.filter(s => !['expense_categories', 'payment_methods', 'customer_tiers', 'customer_sources', 'order_types', 'delivery_methods', 'scrap_reasons', 'supplier_types', 'task_types'].includes(s.key)).map((setting) => (
                <div key={setting.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: '500' }}>{setting.description || setting.key}</label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input type="text" className="input-field" defaultValue={setting.value || ''} style={{ flex: 1 }} id={`setting-${setting.key}`} />
                    <Button variant="outline" onClick={() => handleSaveSetting(setting.key, document.getElementById(`setting-${setting.key}`).value)}>حفظ</Button>
                  </div>
                </div>
              ))) : (
                <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>لم يتم تكوين إعدادات إضافية</p>
              )}
            </div>
          </Card>
        </>
      )}

      {/* --- Repair Presets Tab --- */}
      {activeTab === 'repair' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAddPresetModalOpen(true)}>قالب جديد</Button>
          </div>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {repairPresetsData.length > 0 ? <Table columns={repairColumns} data={repairPresetsData} /> : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد قوالب أعطال</div>}
          </Card>
        </>
      )}

      {/* --- Points Catalog Tab --- */}
      {activeTab === 'points' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAddPointModalOpen(true)}>مهمة / بند جديد</Button>
          </div>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {pointsCatalogData.length > 0 ? (
               <Table columns={[
                 { header: 'الاسم (المهمة)', accessor: 'task_name' },
                 { header: 'النقاط المستحقة', render: (r) => <strong style={{color:'var(--accent-green)'}}>{r.points} نقطة</strong> },
                 { header: 'الوصف', accessor: 'description' },
               ]} data={pointsCatalogData} />
            ) : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>لا توجد عناصر في الكتالوج</div>}
          </Card>
        </>
      )}

      {/* --- Modals --- */}
      <Modal isOpen={isAddUserModalOpen} onClose={() => setAddUserModalOpen(false)} title="إنشاء حساب مستخدم جديد" maxWidth="600px">
        <form onSubmit={handleAddWorker} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div style={{ backgroundColor: 'rgba(59, 130, 246, 0.05)', padding: '1.25rem', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <h4 style={{ margin: '0 0 1rem 0', color: 'var(--accent-blue)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Users size={18} />
              البيانات الشخصية والدخول
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="input-group">
                <label className="input-label" style={{ fontWeight: 'bold' }}>الاسم الكامل</label>
                <input name="name" type="text" className="input-field" placeholder="الاسم الذي يظهر داخل النظام" required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                <div className="input-group">
                  <label className="input-label" style={{ fontWeight: 'bold' }}>اسم المستخدم (Login)</label>
                  <input name="username" type="text" className="input-field" placeholder="مثال: ahmed" required style={{ direction: 'ltr', textAlign: 'left' }} />
                </div>
                <div className="input-group">
                  <label className="input-label" style={{ fontWeight: 'bold' }}>كلمة المرور (PIN)</label>
                  <input name="pin_code" type="password" className="input-field" placeholder="***" required style={{ direction: 'ltr', textAlign: 'center', letterSpacing: '3px' }} />
                </div>
              </div>
              <div className="input-group">
                <label className="input-label" style={{ fontWeight: 'bold' }}>الراتب الأساسي (إن وجد)</label>
                <input name="base_salary" type="number" className="input-field" placeholder="مثال: 4000" defaultValue={0} />
              </div>
            </div>
          </div>

          <div style={{ backgroundColor: 'rgba(139, 92, 246, 0.05)', padding: '1.25rem', borderRadius: '12px', border: '1px solid var(--border)' }}>
             <h4 style={{ margin: '0 0 1rem 0', color: 'var(--accent-blue)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <SettingsIcon size={18} />
              الصلاحيات والربط
            </h4>
            <div className="input-group" style={{ marginBottom: '1rem' }}>
              <label className="input-label" style={{ fontWeight: 'bold' }}>نوع الصلاحية (Role)</label>
              <select name="role" className="input-field" required>
                <option value="admin">مدير النظام (Admin) - كل الصلاحيات</option>
                <option value="technician">فني (Technician) - ورشة الصيانة والمهام فقط</option>
                <option value="sales">مبيعات (Sales) - الطلبات والعملاء فقط</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label" style={{ fontWeight: 'bold' }}>هل هذا الموظف شريك في الشركة؟ (شريك عامل)</label>
              <select name="partner_id" className="input-field">
                <option value="">لا، مجرد موظف عادي</option>
                {partnersData.map(p => (
                  <option key={p.id} value={p.id}>نعم، اربطه بالشريك: {p.name}</option>
                ))}
              </select>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                إذا اخترت شريكاً، سيتم دمج راتبه الأساسي مع أرباحه الاستثمارية لاحقاً.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
            <Button variant="outline" onClick={() => setAddUserModalOpen(false)} type="button" style={{ minWidth: '100px' }}>إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting} icon={<Plus size={16} />} style={{ minWidth: '150px' }}>{submitting ? 'جاري الحفظ...' : 'حفظ المستخدم'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!editingUserPass} onClose={() => setEditingUserPass(null)} title={`إعادة تعيين كلمة مرور`} maxWidth="500px">
        {editingUserPass && (
          <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            <div style={{ padding: '1rem', backgroundColor: 'rgba(234, 179, 8, 0.1)', border: '1px solid var(--accent-orange)', borderRadius: '12px' }}>
              <p style={{ margin: 0, color: 'var(--accent-orange)', fontSize: '0.95rem' }}>
                أنت تقوم الآن بتغيير كلمة المرور الخاصة بالمستخدم: <strong>{editingUserPass?.name}</strong>
              </p>
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontWeight: 'bold' }}>كلمة المرور الجديدة (PIN)</label>
              <input name="new_pin" type="password" className="input-field" required minLength={4} placeholder="####" style={{ textAlign: 'center', fontSize: '1.5rem', letterSpacing: '8px' }} autoFocus />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <Button variant="outline" onClick={() => setEditingUserPass(null)} type="button">إلغاء</Button>
              <Button variant="primary" type="submit" disabled={submitting} style={{ backgroundColor: 'var(--accent-orange)', borderColor: 'var(--accent-orange)' }}>
                {submitting ? 'جاري الحفظ...' : 'تأكيد التغيير'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

          <Modal isOpen={isAddPresetModalOpen} onClose={() => setAddPresetModalOpen(false)} title="إضافة قالب عطل جديد" maxWidth="600px">
        <form onSubmit={handleAddPreset} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">اسم العطل</label><input name="name" type="text" className="input-field" placeholder="مثال: تغيير خلايا تالفة" required /></div>
          <div className="input-group"><label className="input-label">السبب الشائع</label><input name="cause" type="text" className="input-field" required /></div>
          <div className="input-group"><label className="input-label">طريقة الإصلاح (الإجراء الافتراضي)</label><textarea name="fix" className="input-field" rows="3" required></textarea></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
             <div className="input-group"><label className="input-label">الاجور التقديرية (ج)</label><input name="cost" type="number" className="input-field" placeholder="0" required /></div>
             <div className="input-group"><label className="input-label">ساعات العمل المتوقعة</label><input name="hours" type="number" className="input-field" required step="0.5" /></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setAddPresetModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري الحفظ...' : 'إضافة القالب'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isAddPointModalOpen} onClose={() => setAddPointModalOpen(false)} title="إضافة مهمة إلى كتالوج المهام/النقاط" maxWidth="600px">
        <form onSubmit={async (e) => {
           e.preventDefault();
           setSubmitting(true);
           try {
              const { pointsApi } = await import('../../api');
              await pointsApi.createCatalogEntry({
                 task_name: e.target.name.value,
                 points: parseFloat(e.target.base_points.value),
                 description: e.target.description.value,
                 unit_label: "للمهمة",
                 effective_from: new Date().toISOString().split('T')[0]
              });
              setAddPointModalOpen(false);
              loadData();
           } catch(err) { customAlert(err.message); }
           finally { setSubmitting(false); }
        }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group"><label className="input-label">اسم المهمة</label><input name="name" type="text" className="input-field" placeholder="مثال: إضافة بوردة حماية لبطارية" required /></div>
          <div className="input-group"><label className="input-label">عدد النقاط المستحقة</label><input name="base_points" type="number" className="input-field" placeholder="مثال: 5" required min="1" step="0.5" /></div>
          <div className="input-group"><label className="input-label">وصف تفصيلي (اختياري)</label><textarea name="description" className="input-field" rows="3"></textarea></div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button variant="outline" onClick={() => setAddPointModalOpen(false)} type="button">إلغاء</Button>
            <Button variant="primary" type="submit" disabled={submitting}>{submitting ? 'جاري الحفظ...' : 'إضافة المهمة'}</Button>
          </div>
        </form>
      </Modal>

    </div>
  );
};
