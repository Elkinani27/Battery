import React, { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout/Layout';
import { GlobalModal } from './components/ui/GlobalModal';
import { Loader } from 'lucide-react';

const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const Login = lazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const OrderList = lazy(() => import('./pages/orders/OrderList').then(m => ({ default: m.OrderList })));
const OrderDetail = lazy(() => import('./pages/orders/OrderDetail').then(m => ({ default: m.OrderDetail })));
const OrderForm = lazy(() => import('./pages/orders/OrderForm').then(m => ({ default: m.OrderForm })));
const OrderEditForm = lazy(() => import('./pages/orders/OrderEditForm').then(m => ({ default: m.OrderEditForm })));
const InvoicePrint = lazy(() => import('./pages/orders/InvoicePrint').then(m => ({ default: m.InvoicePrint })));
const Inventory = lazy(() => import('./pages/inventory/Inventory').then(m => ({ default: m.Inventory })));
const InventorySettings = lazy(() => import('./pages/inventory/InventorySettings').then(m => ({ default: m.InventorySettings })));
const Finance = lazy(() => import('./pages/finance/Finance').then(m => ({ default: m.Finance })));
const CustomerList = lazy(() => import('./pages/customers/CustomerList').then(m => ({ default: m.CustomerList })));
const CustomerDetail = lazy(() => import('./pages/customers/CustomerDetail').then(m => ({ default: m.CustomerDetail })));
const Settings = lazy(() => import('./pages/settings/Settings').then(m => ({ default: m.Settings })));
const ActivityLogPage = lazy(() => import('./pages/settings/ActivityLogPage').then(m => ({ default: m.ActivityLogPage })));
const Tasks = lazy(() => import('./pages/tasks/Tasks').then(m => ({ default: m.Tasks })));
const Calculator = lazy(() => import('./pages/calculator/Calculator').then(m => ({ default: m.Calculator })));
const Staff = lazy(() => import('./pages/staff/Staff').then(m => ({ default: m.Staff })));
const Suppliers = lazy(() => import('./pages/suppliers/Suppliers').then(m => ({ default: m.Suppliers })));
const FixedAssets = lazy(() => import('./pages/assets/FixedAssets').then(m => ({ default: m.FixedAssets })));
const Accounting = lazy(() => import('./pages/accounting/Accounting').then(m => ({ default: m.Accounting })));
const Warranty = lazy(() => import('./pages/warranty/Warranty').then(m => ({ default: m.Warranty })));
const Equipment = lazy(() => import('./pages/equipment/Equipment').then(m => ({ default: m.Equipment })));
const QA = lazy(() => import('./pages/qa/QA').then(m => ({ default: m.QA })));
const Templates = lazy(() => import('./pages/templates/Templates').then(m => ({ default: m.Templates })));

/**
 * ProtectedRoute — redirects to /login if user isn't authenticated.
 */
function ProtectedRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

/**
 * AdminRoute — redirects non-admin users to dashboard.
 */
function AdminRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

function LazyFallback() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
      <Loader size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-blue)' }} />
    </div>
  );
}

function AppRoutes() {
  return (
    <Suspense fallback={<LazyFallback />}>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<OrderList />} />
          <Route path="orders/new" element={<OrderForm />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="orders/:id/edit" element={<OrderEditForm />} />
          <Route path="orders/:id/invoice" element={<InvoicePrint />} />

          <Route path="inventory" element={<Inventory />} />
          <Route path="inventory/settings" element={<InventorySettings />} />
          <Route path="calculator" element={<Calculator />} />
          <Route path="finance" element={<AdminRoute><Finance /></AdminRoute>} />
          <Route path="accounting" element={<AdminRoute><Accounting /></AdminRoute>} />
          <Route path="partners" element={<Navigate to="/staff" replace />} />
          <Route path="staff" element={<AdminRoute><Staff /></AdminRoute>} />

          <Route path="customers" element={<CustomerList />} />
          <Route path="customers/:id" element={<CustomerDetail />} />

          <Route path="tasks" element={<Tasks />} />
          <Route path="settings" element={<AdminRoute><Settings /></AdminRoute>} />
          <Route path="settings/activity" element={<AdminRoute><ActivityLogPage /></AdminRoute>} />
          <Route path="suppliers" element={<AdminRoute><Suppliers /></AdminRoute>} />
          <Route path="fixed-assets" element={<AdminRoute><FixedAssets /></AdminRoute>} />

          <Route path="warranty" element={<Warranty />} />
          <Route path="equipment" element={<AdminRoute><Equipment /></AdminRoute>} />
          <Route path="qa" element={<QA />} />
          <Route path="templates" element={<AdminRoute><Templates /></AdminRoute>} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

function App() {
  useEffect(() => {
    const handleWheel = (e) => {
      if (document.activeElement && document.activeElement.type === 'number') {
        document.activeElement.blur();
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <GlobalModal />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
