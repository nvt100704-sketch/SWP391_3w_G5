import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckoutSummary, orderApi, PaymentMethod } from '../api/orderApi';
import { productManagementError } from '../api/productManagementApi';
import { profileApi } from '../api/profileApi';
import { appliedVoucherStorage, ApplyVoucherResult, voucherApi } from '../api/voucherApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormInput } from '../components/FormInput';
import { Header } from '../components/Header';
import { VoucherApplyBox } from '../components/VoucherApplyBox';
import { orderMoney } from './orderFormatting';
import './OrderPages.css';

interface CheckoutLocationState {
  voucherCode?: string | null;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [summary, setSummary] = useState<CheckoutSummary>();
  const [appliedVoucher, setAppliedVoucher] = useState<ApplyVoucherResult | null>(null);
  const [fields, setFields] = useState({ recipientName: '', recipientPhone: '', shippingAddress: '' });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleVoucherChange = useCallback((next: ApplyVoucherResult | null) => {
    setAppliedVoucher(next);
    appliedVoucherStorage.set(next?.code ?? null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const state = location.state as CheckoutLocationState | null;
    const initialVoucherCode =
      state && state.voucherCode !== undefined
        ? state.voucherCode
        : appliedVoucherStorage.get();

    if (initialVoucherCode) {
      appliedVoucherStorage.set(initialVoucherCode);
    }

    orderApi.checkout(controller.signal, initialVoucherCode).then(async result => {
      if (controller.signal.aborted) return;
      if (result.items.length > 0 && result.voucherCode) {
        try {
          const applied = await voucherApi.applyVoucher({
            code: result.voucherCode,
            orderSubtotal: result.subtotal,
          });
          if (!controller.signal.aborted) {
            setAppliedVoucher(applied);
            appliedVoucherStorage.set(applied.code);
          }
        } catch {
          if (!controller.signal.aborted) {
            setAppliedVoucher(null);
            appliedVoucherStorage.clear();
          }
        }
      } else if (initialVoucherCode && !result.voucherCode) {
        setAppliedVoucher(null);
        appliedVoucherStorage.clear();
      }
      if (!controller.signal.aborted) {
        setSummary(result);
      }
    }).catch(err => {
      if (!controller.signal.aborted) setError(productManagementError(err, 'Không thể tải đơn hàng để thanh toán.'));
    });
    profileApi.getOwnProfile().then(profile => {
      if (!controller.signal.aborted) {
        setFields(current => ({
          recipientName: current.recipientName || profile.fullName,
          recipientPhone: current.recipientPhone || profile.phone || '',
          shippingAddress: current.shippingAddress || profile.address || '',
        }));
      }
    }).catch(() => {});
    return () => controller.abort();
  }, [location.state]);

  const voucherDiscount = appliedVoucher ? appliedVoucher.discountAmount : 0;
  const finalTotal = summary
    ? Math.max(0, summary.subtotal - voucherDiscount + summary.shippingFee)
    : 0;

  const place = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!summary?.items.length || saving) return;
    setError('');
    setSaving(true);
    try {
      const order = await orderApi.place({
        recipientName: fields.recipientName.trim(),
        recipientPhone: fields.recipientPhone.trim(),
        shippingAddress: fields.shippingAddress.trim(),
        paymentMethod,
        expectedTotal: finalTotal,
        selectedItems: summary.items.map(item => ({ productId: item.productId, quantity: item.quantity })),
        voucherCode: appliedVoucher?.code ?? null,
      });
      appliedVoucherStorage.clear();
      if (order.paymentUrl) window.location.assign(order.paymentUrl);
      else navigate(`/orders/${order.orderId}`, { replace: true });
    } catch (err) {
      setError(productManagementError(err, 'Không thể đặt hàng.'));
      setSaving(false);
    }
  };

  return <><Header /><main className="order-page">
    <Link className="order-link" to="/cart">← Quay về giỏ hàng</Link>
    <h1>Thanh toán</h1>
    {error && <Alert type="error" message={error} />}
    {!summary && !error && <p role="status">Đang tải sản phẩm đã chọn...</p>}
    {summary && summary.items.length === 0 && <div className="order-card">
      <p>Bạn chưa chọn sản phẩm để đặt hàng.</p><Link className="order-link" to="/cart">Chọn sản phẩm trong giỏ</Link>
    </div>}
    {!!summary?.items.length && <form className="order-layout" onSubmit={place}>
      <div className="order-stack">
        <section className="order-card">
          <h2>Thông tin giao hàng</h2>
          <fieldset className="order-fields" disabled={saving}>
            <FormInput name="recipient-name" label="Tên người nhận" maxLength={150} autoComplete="shipping name"
              required value={fields.recipientName} onChange={e => setFields({ ...fields, recipientName: e.target.value })} />
            <FormInput name="recipient-phone" label="Số điện thoại" type="tel" autoComplete="shipping tel"
              maxLength={16} required value={fields.recipientPhone} onChange={e => setFields({ ...fields, recipientPhone: e.target.value })} />
            <label className="order-field">Địa chỉ giao hàng
              <textarea className="bs-input" autoComplete="shipping street-address" rows={3} maxLength={500}
                required value={fields.shippingAddress} onChange={e => setFields({ ...fields, shippingAddress: e.target.value })} />
            </label>
          </fieldset>
        </section>
        <section className="order-card">
          <h2>Phương thức thanh toán</h2>
          <fieldset className="order-fields" aria-label="Phương thức thanh toán" disabled={saving}>
            <label className="order-option">
              <input name="payment-method" type="radio" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} />
              Thanh toán khi nhận hàng (COD)
            </label>
            <label className="order-option">
              <input name="payment-method" type="radio" checked={paymentMethod === 'VNPAY'} onChange={() => setPaymentMethod('VNPAY')} />
              Thanh toán qua VNPay Sandbox
            </label>
          </fieldset>
        </section>
      </div>
      <section className="order-card">
        <h2>Tóm tắt đơn hàng</h2>
        <ul className="order-lines">{summary.items.map(item =>
          <li key={item.productId}><span>{item.name} <small>× {item.quantity}</small></span>
            <strong>{orderMoney(item.quantity * item.unitPrice)}</strong></li>
        )}</ul>
        <VoucherApplyBox
          orderSubtotal={summary.subtotal}
          applied={appliedVoucher}
          onAppliedChange={handleVoucherChange}
        />
        <dl className="order-totals">
          <dt>Tạm tính</dt><dd>{orderMoney(summary.subtotal)}</dd>
          {voucherDiscount > 0 && (
            <>
              <dt style={{ color: '#047857' }}>Giảm giá{appliedVoucher?.code ? ` (${appliedVoucher.code})` : ''}</dt>
              <dd style={{ color: '#047857' }}>−{orderMoney(voucherDiscount)}</dd>
            </>
          )}
          <dt>Phí vận chuyển</dt><dd>{summary.shippingFee === 0 ? 'Miễn phí' : orderMoney(summary.shippingFee)}</dd>
          <dt>Tổng thanh toán</dt><dd>{orderMoney(finalTotal)}</dd>
        </dl>
        <Button type="submit" fullWidth loading={saving}>{paymentMethod === 'COD' ? 'Đặt hàng' : 'Thanh toán VNPay'}</Button>
        <Link className="order-link" to="/orders">Xem đơn hàng của tôi</Link>
      </section>
    </form>}
  </main></>;
}
