import React, { useSyncExternalStore } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ProductPage } from '../pages/ProductPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { LoginPage } from '../pages/LoginPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { OrderHistoryPage } from '../pages/OrderHistoryPage';
import { OrderDetailPage } from '../pages/OrderDetailPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminPlaceholderPage } from '../pages/admin/AdminPlaceholderPage';
import { AdminCategoryPage } from '../pages/admin/AdminCategoryPage';
import { AdminProductsPage } from '../pages/admin/AdminProductsPage';
import { AdminVoucherPage } from '../pages/admin/AdminVoucherPage';
import { InventoryPage } from '../pages/staff/InventoryPage';
import { StaffOrderDetailPage } from '../pages/staff/StaffOrderDetailPage';
import { StaffOrdersPage } from '../pages/staff/StaffOrdersPage';
import { StaffProductsPage } from '../pages/staff/StaffProductsPage';
import { StaffProductDetailPage } from '../pages/staff/StaffProductDetailPage';
import { VoucherPage } from '../pages/VoucherPage';
import { authStorage, AuthUser } from '../utils/authStorage';

const getSessionRole = () => authStorage.getToken() ? authStorage.getUser()?.role : undefined;

const ProductRoleRoute: React.FC<{ role: AuthUser['role']; children: React.ReactNode }> = ({ role, children }) => {
  const currentRole = useSyncExternalStore(authStorage.subscribe, getSessionRole);
  if (!currentRole) return <Navigate to="/login" replace />;
  if (currentRole !== role && !(role === 'STAFF' && currentRole === 'ADMIN')) return <Navigate to="/" replace />;
  return <>{children}</>;
};

// Order routes are distinct for staff and admin; old staff links redirect safely.
const OrderRoleRoute: React.FC<{ role: 'STAFF' | 'ADMIN'; children: React.ReactNode }> = ({ role, children }) => {
  const currentRole = useSyncExternalStore(authStorage.subscribe, getSessionRole);
  const location = useLocation();
  if (!currentRole) return <Navigate to="/login" replace />;
  if (currentRole === 'CUSTOMER') return <Navigate to="/" replace />;
  if (currentRole !== role) {
    const path = location.pathname.replace(/^\/(staff|admin)\/orders/, `/${currentRole.toLowerCase()}/orders`);
    return <Navigate to={{ pathname: path, search: location.search }} replace />;
  }
  return <>{children}</>;
};

const AdminRoute: React.FC = () => {
  const token = authStorage.getToken();
  const user = authStorage.getUser();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role === 'CUSTOMER') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
};

export const AppRoutes: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProductPage />} />
        <Route path="/products" element={<ProductPage />} />
        <Route path="/products/:id" element={<ProductDetailPage />} />
        <Route path="/vouchers" element={<VoucherPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<ProductRoleRoute role="CUSTOMER"><CheckoutPage /></ProductRoleRoute>} />
        <Route path="/orders" element={<ProductRoleRoute role="CUSTOMER"><OrderHistoryPage /></ProductRoleRoute>} />
        <Route path="/orders/:id" element={<ProductRoleRoute role="CUSTOMER"><OrderDetailPage /></ProductRoleRoute>} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/orders" element={<OrderRoleRoute role="ADMIN"><StaffOrdersPage key="admin" role="admin" /></OrderRoleRoute>} />
          <Route path="/staff/orders" element={<OrderRoleRoute role="STAFF"><StaffOrdersPage key="staff" role="staff" /></OrderRoleRoute>} />
          <Route path="/admin/orders/:id" element={<OrderRoleRoute role="ADMIN"><StaffOrderDetailPage key="admin" role="admin" /></OrderRoleRoute>} />
          <Route path="/staff/orders/:id" element={<OrderRoleRoute role="STAFF"><StaffOrderDetailPage key="staff" role="staff" /></OrderRoleRoute>} />
          <Route path="/admin/categories" element={<AdminCategoryPage />} />
          <Route path="/admin/products" element={<ProductRoleRoute role="ADMIN"><AdminProductsPage /></ProductRoleRoute>} />
          <Route path="/staff/products" element={<ProductRoleRoute role="STAFF"><StaffProductsPage /></ProductRoleRoute>} />
          <Route path="/staff/products/:id" element={<ProductRoleRoute role="STAFF"><StaffProductDetailPage /></ProductRoleRoute>} />
          <Route path="/admin/categories" element={<AdminPlaceholderPage title="Quản lý danh mục" />} />
          <Route path="/admin/inventory" element={<InventoryPage />} />
          <Route path="/admin/vouchers" element={<AdminVoucherPage />} />
          <Route path="/admin/users" element={<AdminPlaceholderPage title="Quản lý tài khoản" />} />
          <Route path="/admin/reviews" element={<AdminPlaceholderPage title="Quản lý đánh giá" />} />  
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
