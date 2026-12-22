import { MovementPage } from '../pages/staff/MovementPage';
import { ReceiptDetailPage } from '../pages/staff/ReceiptDetailPage';
import { CreateReceiptPage } from '../pages/staff/CreateReceiptPage';
import { ReceiptListPage } from '../pages/staff/ReceiptListPage';
import { ChangePasswordPage } from '../pages/customer/ChangePasswordPage';
import { UpdateProfilePage } from '../pages/customer/UpdateProfilePage';
import React, { useSyncExternalStore } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { ProductPage } from '../pages/ProductPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { LoginPage } from '../pages/LoginPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { OrderHistoryPage } from '../pages/OrderHistoryPage';
import { OrderDetailPage } from '../pages/OrderDetailPage';
import { CustomerLayout } from '../components/CustomerLayout';
import { ProfilePage } from '../pages/customer/ProfilePage';
import { MyFeedbackList } from '../components/MyFeedbackList';
import { SavedVoucherList } from '../components/SavedVoucherList';
import { RegisterPage } from '../pages/RegisterPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminCategoryPage } from '../pages/admin/AdminCategoryPage';
import { AdminProductsPage } from '../pages/admin/AdminProductsPage';
import { AdminReviewPage } from '../pages/admin/AdminReviewPage';
import { AdminVoucherPage } from '../pages/admin/AdminVoucherPage';
import { AdminStaffPage } from '../pages/admin/AdminStaffPage';
import { InventoryPage } from '../pages/staff/InventoryPage';
import { StaffProductsPage } from '../pages/staff/StaffProductsPage';
import { StaffProductDetailPage } from '../pages/staff/StaffProductDetailPage';
import { StaffOrdersPage } from '../pages/staff/StaffOrdersPage';
import { StaffOrderDetailPage } from '../pages/staff/StaffOrderDetailPage';
import { StaffNotificationsPage } from '../pages/staff/StaffNotificationsPage';
import { CustomerNotificationsPage } from '../pages/customer/CustomerNotificationsPage';
import { CustomerListPage, CustomerDetailPage } from '../pages/customer-management/CustomerManagementPages';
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
        <Route path="/profile" element={<Navigate to="/customer/profile" replace />} />
        <Route element={<ProductRoleRoute role="CUSTOMER"><CustomerLayout /></ProductRoleRoute>}>
          <Route path="/customer" element={<Navigate to="/customer/profile" replace />} />
          <Route path="/customer/profile" element={<ProfilePage />} />
          <Route path="/customer/profile/edit" element={<UpdateProfilePage />} />
          <Route path="/customer/change-password" element={<ChangePasswordPage />} />
          <Route path="/customer/orders" element={<OrderHistoryPage />} />
          <Route path="/customer/orders/:id" element={<OrderDetailPage />} />
          <Route path="/orders" element={<OrderHistoryPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/customer/vouchers" element={<div className="bs-management-content"><h1>Ví voucher</h1><SavedVoucherList /></div>} />
          <Route path="/customer/reviews" element={<div className="bs-management-content"><h1>Nhận xét của tôi</h1><MyFeedbackList /></div>} />
          <Route path="/customer/notifications" element={<CustomerNotificationsPage />} />
        </Route>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* ADMIN-only Subsystem */}
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/customers" element={<CustomerListPage role="admin" />} />
          <Route path="/admin/customers/:id" element={<CustomerDetailPage role="admin" />} />
          <Route path="/admin/orders" element={<StaffOrdersPage role="admin" />} />
          <Route path="/admin/orders/:id" element={<StaffOrderDetailPage role="admin" />} />
          <Route path="/admin/products" element={<AdminProductsPage />} />
          <Route path="/admin/products/:id" element={<StaffProductDetailPage />} />
          <Route path="/admin/categories" element={<AdminCategoryPage />} />
          <Route path="/admin/inventory" element={<InventoryPage />} />
          <Route path="/admin/inventory/history" element={<MovementPage />} />
          <Route path="/admin/inventory/receipts/:id/review" element={<ReceiptDetailPage review />} />
          <Route path="/admin/inventory/receipts/:id" element={<ReceiptDetailPage />} />
          <Route path="/admin/inventory/receipts/new" element={<CreateReceiptPage />} />
          <Route path="/admin/inventory/receipts" element={<ReceiptListPage />} />
          <Route path="/admin/vouchers" element={<AdminVoucherPage />} />
          <Route path="/admin/users" element={<AdminStaffPage />} />
          <Route path="/admin/reviews" element={<AdminReviewPage />} />
        </Route>

        {/* STAFF-only Subsystem */}
        <Route element={<StaffRoute />}>
          <Route path="/staff" element={<Navigate to="/staff/orders" replace />} />
          <Route path="/staff/customers" element={<CustomerListPage role="staff" />} />
          <Route path="/staff/customers/:id" element={<CustomerDetailPage role="staff" />} />
          <Route path="/staff/orders" element={<StaffOrdersPage role="staff" />} />
          <Route path="/staff/orders/:id" element={<StaffOrderDetailPage role="staff" />} />
          <Route path="/staff/products" element={<StaffProductsPage />} />
          <Route path="/staff/products/:id" element={<StaffProductDetailPage />} />
          <Route path="/staff/categories" element={<AdminCategoryPage />} />
          <Route path="/staff/inventory" element={<InventoryPage />} />
          <Route path="/staff/inventory/history" element={<MovementPage />} />
          <Route path="/staff/inventory/receipts/:id" element={<ReceiptDetailPage />} />
          <Route path="/staff/inventory/receipts/new" element={<CreateReceiptPage />} />
          <Route path="/staff/inventory/receipts" element={<ReceiptListPage />} />
          <Route path="/staff/reviews" element={<AdminReviewPage />} />
          <Route path="/staff/notifications" element={<StaffNotificationsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
