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
  return <CartContent key={customerId} customerId={customerId} />;
};

function CartContent({ customerId }: { customerId: number }) {
  const [items, setItems] = useState<CartItem[]>();
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<number>();
  const [notices, setNotices] = useState<string[]>([]);
  const [busy, setBusy] = useState<number>();
  useEffect(() => {
    let active = true;
    cartApi.view(customerId).then(response => { if (active) { setItems(response.items); setNotices(response.notices); } }, (reason: unknown) => {
      if (active) setError(productManagementError(reason, 'Không thể tải giỏ hàng.'));
    });
    return () => { active = false; };
  }, [customerId]);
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
  const update = async (item: CartItem, quantity: number) => {
    if (busy !== undefined || quantity < 1) return;
    setBusy(item.cartItemId); setError('');
    try {
      await cartApi.updateQuantity(item.cartItemId, quantity);
      setItems(current => current?.map(row => row.cartItemId === item.cartItemId ? { ...row, quantity } : row));
    } catch (reason) { setError(productManagementError(reason, 'Không thể cập nhật số lượng.')); }
    finally { setBusy(undefined); }
  };
  const select = async (item: CartItem, selected: boolean) => {
    if (busy !== undefined) return;
    setBusy(item.cartItemId); setError('');
    try {
      await cartApi.select(item.cartItemId, selected);
      setItems(current => current?.map(row => row.cartItemId === item.cartItemId ? { ...row, selected } : row));
    } catch (reason) { setError(productManagementError(reason, 'Không thể chọn sản phẩm.')); }
    finally { setBusy(undefined); }
  };
  return <><Header /><main style={{ maxWidth: '1000px', margin: '0 auto', padding: '24px 16px' }}>
    <h1>Giỏ hàng</h1>
    {error && <Alert type="error" message={error} />}
    {notices.map((notice, index) => <Alert key={index} type="error" message={notice} />)}
    {!items && !error && <p role="status">Đang tải giỏ hàng...</p>}
    {items && (items.length === 0 ? <p>Giỏ hàng của bạn đang trống. <Link to="/products">Xem sản phẩm</Link></p> : <>
      {items.map(item => <article key={item.cartItemId} style={{ display: 'flex', gap: '16px', padding: '16px', marginBottom: '12px', background: 'var(--color-card-bg)', border: '1px solid var(--color-border-subtle)', borderRadius: '8px', opacity: item.deleted || item.status !== 'ACTIVE' || item.availableStock <= 0 ? 0.55 : 1 }}>
        <input type="checkbox" aria-label={`Chọn ${item.name}`} checked={item.selected} disabled={busy !== undefined || item.deleted || item.status !== 'ACTIVE' || item.availableStock <= 0} onChange={event => void select(item, event.target.checked)} />
        {item.imageUrl && <img src={item.imageUrl} alt="" style={{ width: '72px', height: '90px', objectFit: 'contain' }} />}
        <div><strong>{item.name}</strong><p>{money(item.unitPrice)} × {item.quantity} = {money(item.unitPrice * item.quantity)}</p>
          {(item.deleted || item.status !== 'ACTIVE' || item.quantity > item.availableStock) && <p role="status">Sản phẩm không còn đủ hàng hoặc không còn được bán. Tồn khả dụng: {item.availableStock}.</p>}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" aria-label={`Giảm ${item.name}`} disabled={busy !== undefined || item.quantity <= 1 || item.deleted || item.status !== 'ACTIVE' || item.availableStock <= 0} onClick={() => void update(item, item.quantity - 1)}>−</button>
            <span>{item.quantity}</span>
            <button type="button" aria-label={`Tăng ${item.name}`} disabled={busy !== undefined || item.deleted || item.status !== 'ACTIVE' || item.availableStock <= 0} onClick={() => void update(item, item.quantity + 1)}>+</button>
          </div>
          <button type="button" disabled={removing !== undefined} onClick={() => void remove(item.cartItemId)} aria-label={`Xóa ${item.name} khỏi giỏ hàng`}>Xóa</button>
        </div>
      </article>)}
      <p><strong>Tạm tính: {money(items.reduce((total, item) => total + (item.selected ? item.unitPrice * item.quantity : 0), 0))}</strong></p>
    </>)}
  </main></>;
}
