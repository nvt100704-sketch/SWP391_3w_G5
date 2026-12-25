import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { cartApi, CartItem } from '../api/cartApi';
import { productManagementError } from '../api/productManagementApi';
import { appliedVoucherStorage, ApplyVoucherResult, voucherApi } from '../api/voucherApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { VoucherApplyBox } from '../components/VoucherApplyBox';
import { Footer } from '../components/Footer';
import { authStorage } from '../utils/authStorage';

const getCustomerId = () => authStorage.getToken() && authStorage.getUser()?.role === 'CUSTOMER' ? authStorage.getUser()?.userId : null;
const canSelect = (item: CartItem) => !item.deleted && item.status === 'ACTIVE' && item.availableStock > 0;
const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);

export const CartPage: React.FC = () => {
  const customerId = useSyncExternalStore(authStorage.subscribe, getCustomerId);
  if (!customerId) return <Navigate to={authStorage.getToken() ? '/' : '/login'} replace />;
  return <CartContent key={customerId} customerId={customerId} />;
};

function CartContent({ customerId }: { customerId: number }) {
  const navigate = useNavigate();
  const [items, setItems] = useState<CartItem[]>();
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<number>();
  const [notices, setNotices] = useState<string[]>([]);
  const [busy, setBusy] = useState<number | 'all'>();
  const [quantityDrafts, setQuantityDrafts] = useState<Record<number, string>>({});
  const [appliedVoucher, setAppliedVoucher] = useState<ApplyVoucherResult | null>(null);
  const [applyingVoucher, setApplyingVoucher] = useState(false);
  const [voucherToRestore, setVoucherToRestore] = useState(appliedVoucherStorage.get);

  const handleAppliedVoucherChange = useCallback((next: ApplyVoucherResult | null) => {
    setAppliedVoucher(next);
    appliedVoucherStorage.set(next?.code ?? null);
  }, []);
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
    finally {
      setBusy(undefined);
      setQuantityDrafts(current => { const next = { ...current }; delete next[item.cartItemId]; return next; });
    }
  };
  const submitQuantity = (item: CartItem) => {
    const value = quantityDrafts[item.cartItemId];
    if (value === undefined) return;
    const quantity = Number(value);
    if (!value || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 2147483647) {
      setError('Vui lòng nhập số lượng nguyên từ 1 trở lên.');
      setQuantityDrafts(current => { const next = { ...current }; delete next[item.cartItemId]; return next; });
      return;
    }
    if (quantity === item.quantity) {
      setQuantityDrafts(current => { const next = { ...current }; delete next[item.cartItemId]; return next; });
      return;
    }
    void update(item, quantity);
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
  const selectAll = async (selected: boolean) => {
    if (busy !== undefined || removing !== undefined) return;
    setBusy('all');
    setError('');
    try {
      const cart = await cartApi.selectAll(selected);
      setItems(cart.items);
      setNotices(cart.notices);
    } catch (reason) {
      setError(productManagementError(reason, 'Không thể cập nhật lựa chọn trong giỏ hàng.'));
    } finally {
      setBusy(undefined);
    }
  };
  const selectable = items?.filter(canSelect) ?? [];
  const selectedItems = selectable.filter(item => item.selected);
  const allSelected = selectable.length > 0 && selectedItems.length === selectable.length;
  const selectedSubtotal = selectedItems.reduce((total, item) => total + item.unitPrice * item.quantity, 0);

  useEffect(() => {
    if (!items || !voucherToRestore) return;
    if (selectedSubtotal <= 0) {
      setVoucherToRestore(null);
      return;
    }

    let cancelled = false;
    voucherApi
      .applyVoucher({ code: voucherToRestore, orderSubtotal: selectedSubtotal })
      .then((res) => {
        if (!cancelled) handleAppliedVoucherChange(res);
      })
      .catch(() => {
        if (!cancelled) handleAppliedVoucherChange(null);
      })
      .finally(() => {
        if (!cancelled) setVoucherToRestore(null);
      });
    return () => {
      cancelled = true;
    };
  }, [items, selectedSubtotal, voucherToRestore, handleAppliedVoucherChange]);

  const voucherPending = applyingVoucher || !!voucherToRestore ||
    (!!appliedVoucher && Math.abs(appliedVoucher.orderSubtotal - selectedSubtotal) >= 0.01);
  const discountAmount = appliedVoucher?.discountAmount ?? 0;
  const finalTotal = Math.max(0, selectedSubtotal - discountAmount);
  return <div className="storefront-page"><Header /><main className="cart-page">
    <h1>Giỏ hàng {items && <span>({items.length} sản phẩm)</span>}</h1>
    {error && <Alert type="error" message={error} />}
    {notices.map((notice, index) => <Alert key={index} type="error" message={notice} />)}
    {!items && !error && <p role="status">Đang tải giỏ hàng...</p>}
    {items && (items.length === 0 ? <div className="cart-empty"><p>Giỏ hàng của bạn đang trống.</p><Link to="/products">Tiếp tục mua sắm</Link></div> :
      <div className="cart-layout"><section className="cart-list" aria-label="Sản phẩm trong giỏ">
        <div className="cart-columns">
          <label className="cart-select-all">
            <input className="cart-checkbox" type="checkbox" checked={allSelected}
              ref={box => { if (box) box.indeterminate = selectedItems.length > 0 && !allSelected; }}
              disabled={!selectable.length || busy !== undefined || removing !== undefined}
              onChange={event => void selectAll(event.target.checked)} />
            Chọn tất cả
          </label>
          <span>Số lượng</span><span>Thành tiền</span><span />
        </div>
        {items.map(item => {
          const unavailable = !canSelect(item);
          return <article key={item.cartItemId} className={`cart-item ${unavailable ? 'cart-item--unavailable' : ''}`}>
            <input className="cart-checkbox" type="checkbox" aria-label={`Chọn ${item.name}`} checked={item.selected} disabled={busy !== undefined || unavailable} onChange={event => void select(item, event.target.checked)} />
            <div className="cart-product">
              <div className="cart-image">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span>BookStore</span>}</div>
              <div className="cart-product-info"><strong>{item.name}</strong><span>{money(item.unitPrice)}</span>
                {(unavailable || item.quantity > item.availableStock) && <p role="status">Sản phẩm hiện không đủ hàng hoặc không còn được bán.</p>}
              </div>
            </div>
            <div className="cart-quantity" aria-label={`Số lượng ${item.name}`}>
              <button type="button" aria-label={`Giảm ${item.name}`} disabled={busy !== undefined || item.quantity <= 1 || unavailable} onPointerDown={event => event.preventDefault()} onClick={() => void update(item, item.quantity - 1)}>−</button>
              <input type="text" inputMode="numeric" aria-label={`Nhập số lượng ${item.name}`} value={quantityDrafts[item.cartItemId] ?? String(item.quantity)}
                disabled={busy !== undefined || unavailable} onChange={event => {
                  const value = event.target.value;
                  if (/^\d*$/.test(value)) setQuantityDrafts(current => ({ ...current, [item.cartItemId]: value }));
                }} onBlur={() => submitQuantity(item)} onKeyDown={event => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                  if (event.key === 'Escape') {
                    setQuantityDrafts(current => { const next = { ...current }; delete next[item.cartItemId]; return next; });
                  }
                }} />
              <button type="button" aria-label={`Tăng ${item.name}`} disabled={busy !== undefined || unavailable} onPointerDown={event => event.preventDefault()} onClick={() => void update(item, item.quantity + 1)}>+</button>
            </div>
            <strong className="cart-line-total" aria-label={`Thành tiền ${item.name}`}>{money(item.unitPrice * item.quantity)}</strong>
            <button className="cart-remove" type="button" disabled={removing !== undefined || busy !== undefined} onClick={() => void remove(item.cartItemId)} aria-label={`Xóa ${item.name} khỏi giỏ hàng`} title="Xóa sản phẩm">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v6m4-6v6" /></svg>
            </button>
          </article>;
        })}
      </section><aside className="cart-summary">
        <h2>Tạm tính</h2>
        <p><span>{selectedItems.length} sản phẩm đã chọn</span><strong>{money(selectedSubtotal)}</strong></p>
        <VoucherApplyBox
          orderSubtotal={selectedSubtotal}
          applied={appliedVoucher}
          applying={voucherPending}
          onApplyingChange={setApplyingVoucher}
          onAppliedChange={handleAppliedVoucherChange}
        />
        {appliedVoucher && (
          <p className="cart-discount">
            <span>Giảm giá ({appliedVoucher.code})</span>
            <strong>−{money(discountAmount)}</strong>
          </p>
        )}
        <p className="cart-final">
          <span><strong>Tổng tạm tính</strong></span>
          <strong>{money(finalTotal)}</strong>
        </p>
        <Button type="button" fullWidth className="cart-checkout-button"
          disabled={!selectedItems.length || busy !== undefined || removing !== undefined || voucherPending}
          onClick={() => {
            appliedVoucherStorage.set(appliedVoucher?.code ?? null);
            navigate('/checkout');
          }}>Thanh toán</Button>
        <Link to="/products">Tiếp tục mua sắm</Link>
      </aside></div>)}
  </main><Footer /></div>;
}
