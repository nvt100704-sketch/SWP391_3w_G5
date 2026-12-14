import React from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { ManagedProductsList } from '../../components/ManagedProductsList';

export const StaffProductsPage: React.FC = () => (
  <AdminLayout title="Quản lý sản phẩm">
    <div className="bs-management">
      <ManagedProductsList role="staff" />
    </div>
  </AdminLayout>
);
