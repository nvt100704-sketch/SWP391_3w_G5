import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { productManagementApi, productManagementError } from '../../api/productManagementApi';
import { ProductListItem } from '../../api/productApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { ManagedProductsList } from '../../components/ManagedProductsList';
import { ProductDetailsForm } from '../../components/ProductDetailsForm';

export const AdminProductsPage: React.FC = () => {
  const [, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number>();
  const [revision, setRevision] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string }>();

  const remove = async (product: ProductListItem) => {
    if (deletingId !== undefined || !window.confirm(`Xóa sản phẩm “${product.name}” (#${product.productId})?`)) return;

    setFeedback(undefined);
    setDeletingId(product.productId);
    try {
      await productManagementApi.remove(product.productId);
      setFeedback({ type: 'success', message: `Đã xóa sản phẩm #${product.productId}.` });
      setRevision((previous) => previous + 1);
    } catch (err) {
      setFeedback({ type: 'error', message: productManagementError(err, 'Không thể xóa sản phẩm.') });
    } finally {
      setDeletingId(undefined);
    }
  };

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
            revision={revision}
            listAction={
              <Button style={{ width: 'auto' }} disabled={deletingId !== undefined}
                onClick={() => { setFeedback(undefined); setCreating(true); }}>
                Tạo sản phẩm
              </Button>
            }
            rowAction={(product) => (
              <Button variant="secondary" style={{ width: 'auto' }} aria-label={`Xóa ${product.name}`}
                disabled={deletingId !== undefined} loading={deletingId === product.productId}
                onClick={() => void remove(product)}>
                Xóa
              </Button>
            )}
          />
        )}
      </div>
    </AdminLayout>
  );
};
