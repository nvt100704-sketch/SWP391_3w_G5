import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

export function CheckoutPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<CheckoutSummary>();
  const [applyingVoucher, setApplyingVoucher] = useState(false);
  // A request with a null code removes the voucher. No request means the total is confirmed.
  const [quoteRequest, setQuoteRequest] = useState<{ code: string | null } | null>(
    () => ({ code: appliedVoucherStorage.get() }),
  );
  const [quoteError, setQuoteError] = useState('');
  const [fields, setFields] = useState({ recipientName: '', recipientPhone: '', shippingAddress: '' });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleVoucherChange = useCallback((next: ApplyVoucherResult | null) => {
    setQuoteRequest({ code: next?.code ?? null });
  }, []);

  useEffect(() => {
    if (!quoteRequest) return;
    const controller = new AbortController();
    setQuoteError('');
    setError('');
    orderApi.checkout(controller.signal, quoteRequest.code).then(result => {
      if (controller.signal.aborted) return;
      setSummary(result);
      appliedVoucherStorage.set(result.voucherCode);
      setQuoteRequest(null);
      if (quoteRequest.code && !result.voucherCode && result.items.length) {
        setError('Mã giảm giá không còn áp dụng được. Vui lòng kiểm tra lại tổng thanh toán.');
      }
    }).catch(err => {
      if (!controller.signal.aborted) {
        setQuoteError(productManagementError(err, 'Không thể cập nhật tổng thanh toán. Vui lòng thử lại.'));
      }
    });
    return () => controller.abort();
  }, [quoteRequest]);

  useEffect(() => {
    const controller = new AbortController();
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
  }, []);

  const voucherDiscount = summary?.voucherDiscount ?? 0;
  const finalTotal = summary?.totalAmount ?? 0;
  const updatingTotal = applyingVoucher || quoteRequest !== null;

  const place = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!summary?.items.length || saving || updatingTotal) return;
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
    {quoteError && quoteRequest && <div className="order-stack">
      <Alert type="error" message={quoteError} />
      <Button type="button" onClick={() => setQuoteRequest({ ...quoteRequest })}>Thử lại</Button>
    </div>}
    {!summary && !quoteError && <p role="status">Đang tải sản phẩm đã chọn...</p>}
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
          applied={summary.voucherCode ? {
            code: summary.voucherCode, orderSubtotal: summary.subtotal, discountAmount: voucherDiscount,
          } : null}
          applying={updatingTotal || saving}
          onApplyingChange={setApplyingVoucher}
          onAppliedChange={handleVoucherChange}
        />
        <dl className="order-totals">
          <dt>Tạm tính</dt><dd>{orderMoney(summary.subtotal)}</dd>
          {voucherDiscount > 0 && (
            <>
              <dt style={{ color: '#047857' }}>Giảm giá ({summary.voucherCode})</dt>
              <dd style={{ color: '#047857' }}>−{orderMoney(voucherDiscount)}</dd>
            </>
          )}
          <dt>Phí vận chuyển</dt><dd>{summary.shippingFee === 0 ? 'Miễn phí' : orderMoney(summary.shippingFee)}</dd>
          <dt>Tổng thanh toán</dt><dd>{orderMoney(finalTotal)}</dd>
        </dl>
        {updatingTotal && !quoteError && <p role="status">Đang cập nhật tổng thanh toán...</p>}
        <Button type="submit" fullWidth loading={saving} disabled={updatingTotal}>
          {paymentMethod === 'COD' ? 'Đặt hàng' : 'Thanh toán VNPay'}
        </Button>
        <Link className="order-link" to="/orders">Xem đơn hàng của tôi</Link>
      </section>
    </form>}
  </main><Footer /></div>;
}
