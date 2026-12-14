import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { cartApi, CartItem } from '../api/cartApi';
import { productManagementError } from '../api/productManagementApi';
import { Alert } from '../components/Alert';
import { Header } from '../components/Header';
import { authStorage } from '../utils/authStorage';

const getCustomerId = () => authStorage.getToken() && authStorage.getUser()?.role === 'CUSTOMER' ? authStorage.getUser()?.userId : null;
const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);

export const CartPage: React.FC = () => {
  const customerId = useSyncExternalStore(authStorage.subscribe, getCustomerId);
  if (!customerId) return <Navigate to={authStorage.getToken() ? '/' : '/login'} replace />;
  return <CartContent key={customerId} />;
};

function CartContent() {
  const [items, setItems] = useState<CartItem[]>();
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<number>();
  useEffect(() => {
    const controller = new AbortController();
    cartApi.view(controller.signal).then(setItems, (reason: unknown) => {
      if (!controller.signal.aborted) setError(productManagementError(reason, 'Không thể tải giỏ hàng.'));
    });
    return () => controller.abort();
  }, []);
  const remove = async (itemId: number) => {
    if (removing !== undefined) return;
    setRemoving(itemId);
    setError('');
    try {
      await cartApi.remove(itemId);
      setItems(current => current?.filter(item => item.cartItemId !== itemId));
    } catch (reason) {
      setError(productManagementError(reason, 'Không thể xóa sản phẩm.'));
    } finally {
      setRemoving(undefined);
    }
  };
  return <><Header /><main style={{ maxWidth: '1000px', margin: '0 auto', padding: '24px 16px' }}>
    <h1>Giỏ hàng</h1>
    {error && <Alert type="error" message={error} />}
    {!items && !error && <p role="status">Đang tải giỏ hàng...</p>}
    {items && (items.length === 0 ? <p>Giỏ hàng của bạn đang trống. <Link to="/products">Xem sản phẩm</Link></p> : <>
      {items.map(item => <article key={item.cartItemId} style={{ display: 'flex', gap: '16px', padding: '16px', marginBottom: '12px', background: 'var(--color-card-bg)', border: '1px solid var(--color-border-subtle)', borderRadius: '8px' }}>
        {item.imageUrl && <img src={item.imageUrl} alt="" style={{ width: '72px', height: '90px', objectFit: 'contain' }} />}
        <div><strong>{item.name}</strong><p>{money(item.unitPrice)} × {item.quantity} = {money(item.unitPrice * item.quantity)}</p>
          {(item.deleted || item.status !== 'ACTIVE' || item.quantity > item.availableStock) && <p role="status">Sản phẩm không còn đủ hàng hoặc không còn được bán. Tồn khả dụng: {item.availableStock}.</p>}
          <button type="button" disabled={removing !== undefined} onClick={() => void remove(item.cartItemId)} aria-label={`Xóa ${item.name} khỏi giỏ hàng`}>Xóa</button>
        </div>
      </article>)}
      <p><strong>Tạm tính: {money(items.reduce((total, item) => total + item.unitPrice * item.quantity, 0))}</strong></p>
    </>)}
  </main></>;
}
