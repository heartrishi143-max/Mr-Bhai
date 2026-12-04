import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster, toast } from 'react-hot-toast';

import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { NotificationProvider } from './context/NotificationContext';
import CustomerLayout from './layouts/CustomerLayout';
import AdminLayout from './layouts/AdminLayout';
import RiderLayout from './layouts/RiderLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { Loader } from './components/ui';
import { useSiteSettings } from './hooks/useSiteSettings';

import Home from './pages/Home';
import Menu from './pages/Menu';
import Categories from './pages/Categories';
import CategoryDetail from './pages/CategoryDetail';
import FoodDetails from './pages/FoodDetails';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import PaymentResult from './pages/PaymentResult';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import About from './pages/About';
import Contact from './pages/Contact';
import FAQ from './pages/FAQ';
import Account from './pages/Account';
import Addresses from './pages/Addresses';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import OrderTracking from './pages/OrderTracking';
import Notifications from './pages/Notifications';

const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminOrders = lazy(() => import('./pages/admin/Orders'));
const AdminFoods = lazy(() => import('./pages/admin/Foods'));
const AdminCategories = lazy(() => import('./pages/admin/Categories'));
const AdminCustomers = lazy(() => import('./pages/admin/Customers'));
const AdminStaff = lazy(() => import('./pages/admin/Staff'));
const AdminRiders = lazy(() => import('./pages/admin/Riders'));
const AdminAreas = lazy(() => import('./pages/admin/Areas'));
const AdminCoupons = lazy(() => import('./pages/admin/Coupons'));
const AdminPayments = lazy(() => import('./pages/admin/Payments'));
const AdminReviews = lazy(() => import('./pages/admin/Reviews'));
const AdminInventory = lazy(() => import('./pages/admin/Inventory'));
const AdminReports = lazy(() => import('./pages/admin/Reports'));
const AdminSettings = lazy(() => import('./pages/admin/Settings'));
const AdminAudit = lazy(() => import('./pages/admin/Audit'));

const RiderDashboard = lazy(() => import('./pages/rider/Dashboard'));
const RiderHistory = lazy(() => import('./pages/rider/History'));
const RiderOrder = lazy(() => import('./pages/rider/Order'));

function ToastListener() {
  useEffect(() => {
    const handler = (e) => {
      const { type = 'success', message } = e.detail || {};
      if (type === 'success') toast.success(message);
      else if (type === 'error') toast.error(message);
      else toast(message, { icon: '🔔' });
    };
    window.addEventListener('af:toast', handler);
    return () => window.removeEventListener('af:toast', handler);
  }, []);
  return null;
}

export default function App() {
  // Keep the browser tab icon in sync with the admin-configurable favicon URL.
  const { favicon_url: faviconUrl } = useSiteSettings();
  useEffect(() => {
    if (!faviconUrl) return;
    let link = document.querySelector('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = faviconUrl.toLowerCase().endsWith('.svg') ? 'image/svg+xml' : 'image/png';
    link.href = faviconUrl;
  }, [faviconUrl]);

  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <NotificationProvider>
            <ToastListener />
            <Suspense fallback={<div className="grid min-h-[60vh] place-items-center"><Loader label="Loading…" /></div>}>
            <Routes>
              <Route element={<CustomerLayout />}>
                <Route index element={<Home />} />
                <Route path="menu" element={<Menu />} />
                <Route path="categories" element={<Categories />} />
                <Route path="categories/:slug" element={<CategoryDetail />} />
                <Route path="food/:id" element={<FoodDetails />} />
                <Route path="cart" element={<Cart />} />
                <Route path="checkout" element={<Checkout />} />
                <Route path="checkout/payment-success" element={<PaymentResult />} />
                <Route path="checkout/payment-cancel" element={<PaymentResult />} />
                <Route path="login" element={<Login />} />
                <Route path="register" element={<Register />} />
                <Route path="forgot-password" element={<ForgotPassword />} />
                <Route path="reset-password" element={<ResetPassword />} />
                <Route path="about" element={<About />} />
                <Route path="contact" element={<Contact />} />
                <Route path="faq" element={<FAQ />} />
                <Route path="track" element={<OrderTracking />} />
                <Route path="track/:key" element={<OrderTracking />} />
                <Route path="account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
                <Route path="account/addresses" element={<ProtectedRoute><Addresses /></ProtectedRoute>} />
                <Route path="orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
                <Route path="orders/:key" element={<OrderDetail />} />
                <Route path="notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>

              <Route path="/admin" element={<ProtectedRoute roles={['admin', 'staff']}><AdminLayout /></ProtectedRoute>}>
                <Route index element={<AdminDashboard />} />
                <Route path="orders" element={<AdminOrders />} />
                <Route path="foods" element={<AdminFoods />} />
                <Route path="categories" element={<AdminCategories />} />
                <Route path="customers" element={<AdminCustomers />} />
                <Route path="staff" element={<ProtectedRoute roles={['admin']}><AdminStaff /></ProtectedRoute>} />
                <Route path="riders" element={<AdminRiders />} />
                <Route path="areas" element={<AdminAreas />} />
                <Route path="coupons" element={<AdminCoupons />} />
                <Route path="payments" element={<AdminPayments />} />
                <Route path="reviews" element={<AdminReviews />} />
                <Route path="inventory" element={<AdminInventory />} />
                <Route path="reports" element={<AdminReports />} />
                <Route path="settings" element={<ProtectedRoute roles={['admin']}><AdminSettings /></ProtectedRoute>} />
                <Route path="audit" element={<ProtectedRoute roles={['admin']}><AdminAudit /></ProtectedRoute>} />
              </Route>

              <Route path="/rider" element={<ProtectedRoute roles={['rider']}><RiderLayout /></ProtectedRoute>}>
                <Route index element={<RiderDashboard />} />
                <Route path="history" element={<RiderHistory />} />
                <Route path="orders/:id" element={<RiderOrder />} />
              </Route>
            </Routes>
            </Suspense>
          </NotificationProvider>
        </CartProvider>
      </AuthProvider>
      <Toaster position="top-center" toastOptions={{ duration: 3500, style: { fontFamily: 'Plus Jakarta Sans, sans-serif', borderRadius: '12px' } }} />
    </BrowserRouter>
  );
}
