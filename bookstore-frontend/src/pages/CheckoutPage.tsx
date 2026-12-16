import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckoutSummary, orderApi, PaymentMethod } from '../api/orderApi';
import { productManagementError } from '../api/productManagementApi';
import { profileApi } from '../api/profileApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormInput } from '../components/FormInput';
import { Header } from '../components/Header';
import { orderMoney } from './orderFormatting';
import './OrderPages.css';

export function CheckoutPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<CheckoutSummary>();
  const [fields, setFields] = useState({ recipientName: '', recipientPhone: '', shippingAddress: '' });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    orderApi.checkout(controller.signal).then(result => {
      if (!controller.signal.aborted) setSummary(result);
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
  }, []);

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
        expectedTotal: summary.totalAmount,
        selectedItems: summary.items.map(item => ({ productId: item.productId, quantity: item.quantity })),
      });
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
        <dl className="order-totals">
          <dt>Tạm tính</dt><dd>{orderMoney(summary.subtotal)}</dd>
          <dt>Phí vận chuyển</dt><dd>{summary.shippingFee === 0 ? 'Miễn phí' : orderMoney(summary.shippingFee)}</dd>
          <dt>Tổng thanh toán</dt><dd>{orderMoney(summary.totalAmount)}</dd>
        </dl>
        <Button type="submit" fullWidth loading={saving}>{paymentMethod === 'COD' ? 'Đặt hàng' : 'Thanh toán VNPay'}</Button>
        <Link className="order-link" to="/orders">Xem đơn hàng của tôi</Link>
      </section>
    </form>}
  </main></>;
}
