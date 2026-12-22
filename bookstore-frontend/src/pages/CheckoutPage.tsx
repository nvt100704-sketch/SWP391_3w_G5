import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckoutSummary, orderApi, PaymentMethod } from '../api/orderApi';
import { productManagementError } from '../api/productManagementApi';
import { profileApi } from '../api/profileApi';
import { appliedVoucherStorage, ApplyVoucherResult } from '../api/voucherApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormInput } from '../components/FormInput';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { VoucherApplyBox } from '../components/VoucherApplyBox';
import { orderMoney } from './orderFormatting';
import './OrderPages.css';

interface CheckoutLocationState {
  voucherCode?: string | null;
}

function summaryToAppliedVoucher(result: CheckoutSummary): ApplyVoucherResult | null {
  if (!result.voucherCode) return null;
  return {
    voucherId: 0,
    code: result.voucherCode,
    name: result.voucherCode,
    discountType: 'FIXED_AMOUNT',
    discountValue: result.voucherDiscount,
    orderSubtotal: result.subtotal,
    discountAmount: result.voucherDiscount,
    finalAmount: result.totalAmount,
    message: '',
  };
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
    const nextVoucherCode = next?.code ?? null;
    setAppliedVoucher(next);
    appliedVoucherStorage.set(nextVoucherCode);
    orderApi.checkout(undefined, nextVoucherCode).then(result => {
      setSummary(result);
      if (!result.voucherCode) {
        setAppliedVoucher(null);
        appliedVoucherStorage.clear();
      }
    }).catch(err => {
      setError(productManagementError(err, 'Không thể cập nhật tóm tắt đơn hàng.'));
    });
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

    orderApi.checkout(controller.signal, initialVoucherCode).then(result => {
      if (controller.signal.aborted) return;
      setSummary(result);
      if (result.items.length > 0 && result.voucherCode) {
        setAppliedVoucher(summaryToAppliedVoucher(result));
        appliedVoucherStorage.set(result.voucherCode);
      } else {
        setAppliedVoucher(null);
        if (initialVoucherCode) {
          appliedVoucherStorage.clear();
        }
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

  const voucherDiscount = summary?.voucherDiscount ?? 0;
  const finalTotal = summary?.totalAmount ?? 0;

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
        voucherCode: summary.voucherCode ?? null,
      });
      appliedVoucherStorage.clear();
      if (order.paymentUrl) window.location.assign(order.paymentUrl);
      else navigate(`/orders/${order.orderId}`, { replace: true });
    } catch (err) {
      setError(productManagementError(err, 'Không thể đặt hàng.'));
      setSaving(false);
    }
  };

  return <div className="storefront-page"><Header /><main className="order-page">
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
              <dt style={{ color: '#047857' }}>Giảm giá{(summary.voucherCode || appliedVoucher?.code) ? ` (${summary.voucherCode || appliedVoucher?.code})` : ''}</dt>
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
  </main><Footer /></div>;
}
