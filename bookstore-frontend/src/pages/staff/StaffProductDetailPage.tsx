import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { productManagementApi, productManagementError, productStatuses, productStatusLabel, productTypeLabel } from '../../api/productManagementApi';
import { ProductDetail } from '../../api/productApi';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { AdminLayout } from '../../components/AdminLayout';
import { ProductDetailsForm } from '../../components/ProductDetailsForm';
import { authStorage } from '../../utils/authStorage';

const price = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 2 });

export const StaffProductDetailPage: React.FC = () => {
  const { id } = useParams();
  const { search } = useLocation();
  const backPath = authStorage.getUser()?.role === 'STAFF' ? '/staff/products' : '/admin/products';
  return (
    <AdminLayout title="Chi tiết sản phẩm">
      <div className="bs-management bs-management-detail-page">
        <Link className="bs-management-link" to={{ pathname: backPath, search }}>← Danh sách sản phẩm</Link>
        <ProductDetailPanel key={id} id={id ?? ''} />
      </div>
    </AdminLayout>
  );
};

const ProductDetailPanel: React.FC<{ id: string }> = ({ id }) => {
  const [product, setProduct] = useState<ProductDetail>();
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(id)) {
      setError('Mã sản phẩm không hợp lệ.');
      return;
    }
    const controller = new AbortController();
    productManagementApi.detail(id, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setProduct(data);
          setStatus(data.status);
        }
      },
      (err) => {
        if (!controller.signal.aborted) setError(productManagementError(err, 'Không thể tải chi tiết sản phẩm.'));
      },
    );
    return () => controller.abort();
  }, [id]);

  const changeStatus = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product || savingStatus || status === product.status) return;
    setSavingStatus(true);
    setError('');
    setSuccess('');
    try {
      const updated = await productManagementApi.changeStatus(product.productId, status);
      setProduct(updated);
      setStatus(updated.status);
      setSuccess('Đã cập nhật trạng thái sản phẩm.');
    } catch (err) {
      setError(productManagementError(err, 'Không thể cập nhật trạng thái.'));
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <section className="bs-management-card">
      {error && <Alert type="error" message={error} />}
      {success && <Alert type="success" message={success} />}
      {!product && !error && <p role="status">Đang tải chi tiết sản phẩm...</p>}
      {product && (
        <>
          <div className="bs-management-heading">
            <h2>{product.name}</h2>
            {!editing && (
              <Button variant="outline-brand" size="sm" disabled={savingStatus}
                onClick={() => { setEditing(true); setSuccess(''); setError(''); }}>
                Cập nhật thông tin
              </Button>
            )}
          </div>
          {editing ? (
            <ProductDetailsForm product={product} onCancel={() => setEditing(false)} onSave={async (request) => {
              const updated = await productManagementApi.update(product.productId, request);
              setProduct(updated);
              setStatus(updated.status);
              setEditing(false);
              setSuccess('Đã lưu thông tin sản phẩm.');
            }} />
          ) : (
            <>
              <div className="bs-management-detail">
                {product.imageUrl && <img className="bs-management-image" src={product.imageUrl} alt={product.name} />}
                <dl>
                  <dt>Mã sản phẩm</dt><dd>#{product.productId}</dd>
                  <dt>Loại</dt><dd>{productTypeLabel(product.productType)}</dd>
                  <dt>Danh mục</dt><dd>{product.categoryName}</dd>
                  <dt>Giá bán</dt><dd>{price.format(product.sellingPrice)}</dd>
                  <dt>Tồn khả dụng</dt><dd>{product.availableStock}</dd>
                  <dt>Trạng thái</dt><dd>{productStatusLabel(product.status)}</dd>
                  {product.productType === 'BOOK' && (
                    <>
                      <dt>Tác giả</dt><dd>{product.authorName || '—'}</dd>
                      <dt>Nhà xuất bản</dt><dd>{product.publisherName || '—'}</dd>
                    </>
                  )}
                  {product.productType === 'STATIONERY' && <><dt>Thương hiệu</dt><dd>{product.brandName || '—'}</dd></>}
                  <dt>Mô tả</dt><dd className="bs-management-description">{product.description || '—'}</dd>
                </dl>
              </div>
              <form className="bs-management-toolbar" onSubmit={changeStatus}>
                <label className="bs-management-field">
                  Đổi trạng thái
                  <select className="bs-input" value={status} disabled={savingStatus}
                    onChange={(event) => setStatus(event.target.value)}>
                    {!productStatuses.some((option) => option.value === status) && <option value={status}>{status}</option>}
                    {productStatuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <Button type="submit" loading={savingStatus} disabled={status === product.status}>
                  Lưu trạng thái
                </Button>
              </form>
            </>
          )}
        </>
      )}
    </section>
  );
};
