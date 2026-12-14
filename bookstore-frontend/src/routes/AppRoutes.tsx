import React from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { ProductPage } from '../pages/ProductPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { LoginPage } from '../pages/LoginPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminPlaceholderPage } from '../pages/admin/AdminPlaceholderPage';
import { AdminVoucherPage } from '../pages/admin/AdminVoucherPage';
import { authStorage } from '../utils/authStorage';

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
        <Route path="/login" element={<LoginPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/orders" element={<AdminPlaceholderPage title="Quản lý đơn hàng" />} />
          <Route path="/admin/products" element={<AdminPlaceholderPage title="Quản lý sản phẩm" />} />
          <Route path="/admin/categories" element={<AdminPlaceholderPage title="Quản lý danh mục" />} />
          <Route path="/admin/inventory" element={<AdminPlaceholderPage title="Quản lý tồn kho" />} />
          <Route path="/admin/vouchers" element={<AdminVoucherPage />} />
          <Route path="/admin/users" element={<AdminPlaceholderPage title="Quản lý tài khoản" />} />
          <Route path="/admin/reviews" element={<AdminPlaceholderPage title="Quản lý đánh giá" />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
