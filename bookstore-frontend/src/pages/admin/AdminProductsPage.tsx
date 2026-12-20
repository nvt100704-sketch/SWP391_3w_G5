import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { productManagementApi } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { ManagedProductsList } from '../../components/ManagedProductsList';
import { ProductDetailsForm } from '../../components/ProductDetailsForm';

export const AdminProductsPage: React.FC = () => {
  const [, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string }>();

  return (
    <AdminLayout title="Quản lý sản phẩm">
      <div className="bs-management bs-management-content">
        {feedback && <Alert type={feedback.type} message={feedback.message} />}
        {creating ? (
          <section className="bs-management-card">
            <h2>Tạo sản phẩm</h2>
            <ProductDetailsForm onCancel={() => setCreating(false)} onSave={async (request) => {
              const product = await productManagementApi.create(request);
              setFeedback({ type: 'success', message: `Đã tạo ${product.name} với mã #${product.productId}.` });
              setParams(new URLSearchParams(), { replace: true });
              setCreating(false);
            }} />
          </section>
        ) : (
          <ManagedProductsList
            role="admin"
            listAction={
              <Button
                onClick={() => { setFeedback(undefined); setCreating(true); }}>
                + Tạo sản phẩm
              </Button>
            }
          />
        )}
      </div>
    </AdminLayout>
  );
};
