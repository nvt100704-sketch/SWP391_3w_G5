import React, { useSyncExternalStore } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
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
import { AdminReviewPage } from '../pages/admin/AdminReviewPage';
import { AdminVoucherPage } from '../pages/admin/AdminVoucherPage';
import { InventoryPage } from '../pages/staff/InventoryPage';
import { StaffProductsPage } from '../pages/staff/StaffProductsPage';
import { StaffProductDetailPage } from '../pages/staff/StaffProductDetailPage';
import { StaffOrdersPage } from '../pages/staff/StaffOrdersPage';
import { StaffOrderDetailPage } from '../pages/staff/StaffOrderDetailPage';
import { VoucherPage } from '../pages/VoucherPage';
import { authStorage, AuthUser } from '../utils/authStorage';

const getSessionRole = () => (authStorage.getToken() ? authStorage.getUser()?.role : undefined);

const ProductRoleRoute: React.FC<{ role: AuthUser['role']; children: React.ReactNode }> = ({ role, children }) => {
  const currentRole = useSyncExternalStore(authStorage.subscribe, getSessionRole);
  if (!currentRole) return <Navigate to="/login" replace />;
  if (currentRole !== role && !(role === 'STAFF' && currentRole === 'ADMIN')) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const AdminRoute: React.FC = () => {
  const currentRole = useSyncExternalStore(authStorage.subscribe, getSessionRole);

  if (!currentRole) {
    return <Navigate to="/login" replace />;
  }
  if (currentRole === 'STAFF') {
    return <Navigate to="/staff/orders" replace />;
  }
  if (currentRole !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
};

const StaffRoute: React.FC = () => {
  const currentRole = useSyncExternalStore(authStorage.subscribe, getSessionRole);

  if (!currentRole) {
    return <Navigate to="/login" replace />;
  }
  if (currentRole === 'ADMIN') {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (currentRole !== 'STAFF') {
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

        {/* ADMIN-only Subsystem */}
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/orders" element={<StaffOrdersPage role="admin" />} />
          <Route path="/admin/orders/:id" element={<StaffOrderDetailPage role="admin" />} />
          <Route path="/admin/products" element={<AdminProductsPage />} />
          <Route path="/admin/products/:id" element={<StaffProductDetailPage />} />
          <Route path="/admin/categories" element={<AdminCategoryPage />} />
          <Route path="/admin/inventory" element={<InventoryPage />} />
          <Route path="/admin/vouchers" element={<AdminVoucherPage />} />
          <Route path="/admin/users" element={<AdminPlaceholderPage title="Quản lý tài khoản" />} />
          <Route path="/admin/reviews" element={<AdminReviewPage />} />
        </Route>

        {/* STAFF-only Subsystem */}
        <Route element={<StaffRoute />}>
          <Route path="/staff" element={<Navigate to="/staff/orders" replace />} />
          <Route path="/staff/orders" element={<StaffOrdersPage role="staff" />} />
          <Route path="/staff/orders/:id" element={<StaffOrderDetailPage role="staff" />} />
          <Route path="/staff/products" element={<StaffProductsPage />} />
          <Route path="/staff/products/:id" element={<StaffProductDetailPage />} />
          <Route path="/staff/categories" element={<AdminCategoryPage />} />
          <Route path="/staff/inventory" element={<InventoryPage />} />
          <Route path="/staff/reviews" element={<AdminReviewPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
