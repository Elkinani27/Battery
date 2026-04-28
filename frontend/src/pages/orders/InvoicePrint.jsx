import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ordersApi, settingsApi, invoicesApi } from '../../api';
import { Loader, Printer, ArrowRight } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { PAYMENT_MAP } from './OrderDetail'; // To reuse the translated payment types

export const InvoicePrint = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const invoiceId = searchParams.get('invoice_id');
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState(null);
  const [bom, setBom] = useState([]);
  const [payments, setPayments] = useState([]);
  const [invoice, setInvoice] = useState(null);
  
  // App settings
  const [settings, setSettings] = useState({});

  useEffect(() => {
    const baseLoads = [
      ordersApi.get(id),
      ordersApi.getBOM(id),
      settingsApi.getAppSettings(),
    ];
    const invoiceLoad = invoiceId
      ? invoicesApi.get(invoiceId)
      : ordersApi.getPayments(id);

    Promise.all([...baseLoads, invoiceLoad]).then(([orderData, bomData, appSettings, invoiceOrPayments]) => {
      setOrder(orderData);
      setBom(bomData || []);

      if (invoiceId) {
        setInvoice(invoiceOrPayments);
        setPayments(invoiceOrPayments?.payments || []);
      } else {
        setInvoice(null);
        setPayments(invoiceOrPayments || []);
      }

      const settingsMap = {};
      if (appSettings) {
        appSettings.forEach(s => { settingsMap[s.key] = s.value; });
      }
      setSettings(settingsMap);

      setLoading(false);
    }).catch(err => {
      alert('خطأ في تحميل بيانات الفاتورة');
      navigate(`/orders/${id}`);
    });
  }, [id, invoiceId, navigate]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
        <Loader className="spin" size={32} />
      </div>
    );
  }

  // Derived calculations
  const isAssembly = order.order_type === 'assembly';
  const totalPaid = invoice
    ? parseFloat(invoice.amount_paid || 0)
    : payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
  const sellingPrice = parseFloat(order.selling_price) || 0;
  const deliveryCost = parseFloat(order.delivery_cost) || 0;
  const totalDue = invoice
    ? parseFloat(invoice.total_amount || 0)
    : sellingPrice + deliveryCost;
  const remaining = invoice
    ? parseFloat(invoice.amount_remaining || 0)
    : totalDue - totalPaid;

  // Document identity: prefer SaleInvoice number when present, else order serial
  const documentNumber = invoice ? invoice.invoice_number : (order.serial_number || order.id);
  const documentDate = invoice
    ? new Date(invoice.invoice_date).toLocaleDateString('ar-EG')
    : new Date().toLocaleDateString('ar-EG');
  const documentTitle = invoice ? 'فاتورة بيع' : 'فاتورة طلب';
  
  // Print handler
  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ backgroundColor: '#fff', minHeight: '100vh' }}>
      {/* ── Print Controls (Hidden in print) ── */}
      <div className="no-print" style={{ 
        padding: '1rem 2rem', 
        backgroundColor: 'var(--bg-secondary)', 
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <Button variant="outline" icon={<ArrowRight size={16} />} onClick={() => navigate(`/orders/${id}`)}>
          العودة للطلب
        </Button>
        <Button variant="primary" icon={<Printer size={16} />} onClick={handlePrint}>
          طباعة الفاتورة
        </Button>
      </div>

      {/* ── A4 Print Container ── */}
      <div className="print-container" style={{ 
        maxWidth: '210mm', 
        minHeight: '297mm', 
        margin: '0 auto', 
        padding: '20mm',
        backgroundColor: 'white',
        color: 'black',
        fontFamily: "'Tajawal', 'Cairo', sans-serif"
      }}>
        
        {/* Header: Logo & Shop Info vs Invoice Info */}
        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #333', paddingBottom: '1rem', marginBottom: '2rem' }}>
          <div>
            <h1 style={{ fontSize: '2rem', fontWeight: 'bold', margin: '0 0 0.5rem 0' }}>
              {settings.shop_name || 'Odra'}
            </h1>
            <div style={{ color: '#555', fontSize: '0.9rem', lineHeight: '1.5' }}>
              <div>{settings.shop_address || 'العنوان غير مسجل'}</div>
              <div>تليفون: {settings.shop_phone || '---'}</div>
            </div>
          </div>
          <div style={{ textAlign: 'left' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#555', margin: '0 0 0.5rem 0' }}>{documentTitle}</h2>
            <div style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>#{documentNumber}</div>
            <div style={{ fontSize: '0.9rem', color: '#555' }}>
              {invoice ? 'تاريخ الفاتورة' : 'تاريخ الطباعة'}: {documentDate}
            </div>
            {invoice && order.serial_number && (
              <div style={{ fontSize: '0.85rem', color: '#888', marginTop: '0.25rem' }}>
                مرتبطة بالطلب: #{order.serial_number}
              </div>
            )}
          </div>
        </div>

        {/* Customer & Order Meta */}
        <div style={{ display: 'flex', gap: '2rem', marginBottom: '2rem' }}>
          <div style={{ flex: 1, padding: '1rem', border: '1px solid #ddd', borderRadius: '4px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 'bold', borderBottom: '1px solid #ddd', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>بيانات العميل</h3>
            {/* Note: The backend order response might not include the full customer name right now, but assuming it's joined or we show ID for now */}
            <div style={{ marginBottom: '0.25rem' }}>الاسم: <strong>{order.customer_name || `العميل رقم ${order.customer_id}`}</strong></div>
          </div>
          
          <div style={{ flex: 1, padding: '1rem', border: '1px solid #ddd', borderRadius: '4px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 'bold', borderBottom: '1px solid #ddd', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>بيانات الطلب</h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span>نوع الطلب:</span>
              <strong>{isAssembly ? 'تجميع بطارية' : (order.order_type === 'repair' ? 'صيانة بطارية' : order.order_type)}</strong>
            </div>
            {isAssembly && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <span>إعدادات الحزمة:</span>
                <strong dir="ltr">{order.pack_config || `${order.series_count || '?'}S${order.parallel_count || '?'}P`}</strong>
              </div>
            )}
            {isAssembly && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <span>نوع الخلايا:</span>
                <strong>{order.chemistry_used || '---'}</strong>
              </div>
            )}
          </div>
        </div>

        {/* Materials Consumed Table */}
        {bom.length > 0 && (
          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '0.75rem' }}>الخامات المستخدمة</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f5f5f5', borderBottom: '2px solid #ccc' }}>
                  <th style={{ padding: '0.5rem', textAlign: 'right' }}>الصنف</th>
                  <th style={{ padding: '0.5rem', textAlign: 'center' }}>الكمية</th>
                </tr>
              </thead>
              <tbody>
                {bom.map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '0.5rem', textAlign: 'right' }}>{item.item_name}</td>
                    <td style={{ padding: '0.5rem', textAlign: 'center' }} dir="ltr">{Number(item.quantity).toString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Financial Summary */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '3rem' }}>
          <div style={{ width: '300px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '1rem' }}>
              <tbody>
                <tr>
                  <td style={{ padding: '0.5rem', fontWeight: 'bold' }}>سعر البيع</td>
                  <td style={{ padding: '0.5rem', textAlign: 'left', fontWeight: 'bold' }}>{sellingPrice.toLocaleString()} ج</td>
                </tr>
                {deliveryCost > 0 && (
                  <tr>
                    <td style={{ padding: '0.5rem', color: '#555' }}>رسوم التوصيل</td>
                    <td style={{ padding: '0.5rem', textAlign: 'left', color: '#555' }}>{deliveryCost.toLocaleString()} ج</td>
                  </tr>
                )}
                {deliveryCost > 0 && (
                  <tr style={{ borderBottom: '1px solid #ccc' }}>
                    <td style={{ padding: '0.5rem', fontWeight: 'bold' }}>الإجمالي</td>
                    <td style={{ padding: '0.5rem', textAlign: 'left', fontWeight: 'bold' }}>{totalDue.toLocaleString()} ج</td>
                  </tr>
                )}
                <tr style={{ borderBottom: '1px solid #ccc' }}>
                  <td style={{ padding: '0.5rem', color: 'var(--accent-green)' }}>ما تم سداده</td>
                  <td style={{ padding: '0.5rem', textAlign: 'left', color: 'var(--accent-green)' }}>{totalPaid.toLocaleString()} ج</td>
                </tr>
                <tr style={{ backgroundColor: '#f9fafb' }}>
                  <td style={{ padding: '0.75rem', fontWeight: 'bold', fontSize: '1.1rem' }}>المتبقي</td>
                  <td style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 'bold', fontSize: '1.1rem', color: remaining > 0 ? 'var(--accent-red)' : '#333' }}>
                    {remaining.toLocaleString()} ج
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div style={{ marginTop: '5rem', borderTop: '1px solid #ccc', paddingTop: '1rem', textAlign: 'center', fontSize: '0.85rem', color: '#666' }}>
          <div>شكراً لتعاملكم معنا. الدفعة المسددة نهائية ولا تُسترد.</div>
          {order.warranty_months > 0 && (
            <div style={{ marginTop: '0.25rem' }}>يسري الضمان لمدة {order.warranty_months} شهراً من تاريخ الاستلام.</div>
          )}
        </div>
        
      </div>

      {/* Print-specific CSS injected here to ensure clean print layout */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-container, .print-container * {
            visibility: visible;
          }
          .print-container {
            position: absolute;
            left: 0;
            top: 0;
            margin: 0;
            padding: 0;
            box-shadow: none;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};
