import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { orderApi, OrderDetail } from '../api/orderApi';
import { productManagementError } from '../api/productManagementApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { orderDate, orderMoney, orderStatusLabel, paymentName } from './orderFormatting';
import './OrderPages.css';

const paymentLabels = { PENDING: 'Chưa thanh toán', PAID: 'Đã thanh toán', FAILED: 'Thanh toán chưa thành công', EXPIRED: 'Hết hạn' };

export function OrderDetailPage() {
  const { id = '' } = useParams();
  return <OrderDetailContent key={id} id={id} />;
}

function OrderDetailContent({ id }: { id: string }) {
  const [detail, setDetail] = useState<OrderDetail>();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const order = detail?.order;
  const pending = order?.status === 'PENDING_PAYMENT';

  useEffect(() => {
    if (!/^[1-9][0-9]*$/.test(id)) { setError('Mã đơn hàng không hợp lệ.'); return; }
    const controller = new AbortController();
    orderApi.detail(id, controller.signal).then(result => {
      if (!controller.signal.aborted) setDetail(result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(productManagementError(err, 'Không thể tải chi tiết đơn hàng.'));
    });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!pending || busy) return;
    let controller: AbortController | undefined;
    const timer = window.setInterval(() => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      orderApi.detail(id, request.signal).then(result => {
        if (!request.signal.aborted) setDetail(result);
      }).catch(() => {});
    }, 5000);
    return () => { window.clearInterval(timer); controller?.abort(); };
  }, [id, pending, busy]);

  const runAction = async (action: () => Promise<void>) => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(productManagementError(err, 'Không thể thực hiện thao tác với đơn hàng.'));
      setBusy(false);
    }
  };

  const cancel = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      const result = await orderApi.cancel(id, reason.trim());
      setDetail(result);
      setCancelOpen(false);
      if (result.order.status === 'CANCELED') setSuccess('Đã hủy đơn hàng.');
      setBusy(false);
    });
  };

  return <><Header /><main className="order-page">
    <Link className="order-link" to="/orders">← Đơn hàng của tôi</Link>
    <h1>{order ? `Chi tiết đơn #${order.orderId}` : 'Chi tiết đơn hàng'}</h1>
    {error && <Alert type="error" message={error} />}
    {success && <Alert type="success" message={success} />}
    {!detail && !error && <p role="status">Đang tải đơn hàng...</p>}
    {detail && order && <>
      <section className="order-card">
        <div className="order-heading"><h2>Trạng thái đơn hàng</h2>
          <span className="order-status" data-status={order.status}>{orderStatusLabel(order)}</span>
        </div>
        <dl className="order-totals">
          <dt>Ngày đặt</dt><dd>{orderDate(order.createdAt)}</dd>
          <dt>Thanh toán</dt><dd>{paymentName(order.paymentMethod)} · {paymentLabels[order.paymentStatus]}</dd>
          {pending && order.paymentExpiresAt && <><dt>Hạn thanh toán</dt><dd>{orderDate(order.paymentExpiresAt)}</dd></>}
          {detail.confirmedAt && <><dt>Xác nhận lúc</dt><dd>{orderDate(detail.confirmedAt)}</dd></>}
          {detail.deliveredAt && <><dt>Giao lúc</dt><dd>{orderDate(detail.deliveredAt)}</dd></>}
          {detail.canceledAt && <><dt>Hủy lúc</dt><dd>{orderDate(detail.canceledAt)}</dd></>}
          {detail.cancelReason && <><dt>Lý do hủy</dt><dd>{detail.cancelReason}</dd></>}
        </dl>
        {order.cancelPending && <p role="status">Bạn có thể bấm Hủy đơn hàng để hoàn tất yêu cầu hủy trước đó.</p>}
        {order.status === 'CANCELED' && order.paymentMethod === 'VNPAY' && order.paymentStatus === 'PAID' &&
          <Alert type="error" message="VNPay đã ghi nhận thanh toán cho đơn đã hủy. Vui lòng liên hệ cửa hàng để đối soát." />}
        {pending && !order.canRetryPayment && !order.cancelPending &&
          <p role="status">Đã qua hạn thanh toán. Hệ thống đang đối soát với VNPay.</p>}
        <div className="order-row">
          {order.canRetryPayment && <Button type="button" loading={busy}
            onClick={() => void runAction(async () => {
              const result = await orderApi.retry(id);
              if (result.paymentUrl) window.location.assign(result.paymentUrl);
              else setBusy(false);
            })}>Tiếp tục thanh toán VNPay</Button>}
          {order.canCancel ? <Button type="button" variant="outline-danger" disabled={busy || cancelOpen}
            onClick={() => setCancelOpen(true)}>Hủy đơn hàng</Button> :
            <span className="order-disabled-action" tabIndex={0} aria-describedby="cancel-reason">
              <Button type="button" variant="outline-neutral" disabled>Hủy đơn hàng</Button>
              <span id="cancel-reason" role="tooltip">{order.cancelDisabledReason}</span>
            </span>}
        </div>
        {cancelOpen && order.canCancel && <form className="order-fields" onSubmit={cancel}>
          <label className="order-field">Lý do hủy (không bắt buộc)
            <textarea className="bs-input" rows={3} maxLength={500} disabled={busy} value={reason}
              onChange={e => setReason(e.target.value)} />
          </label>
          <div className="order-row">
            <Button type="submit" variant="danger" loading={busy}>Xác nhận hủy</Button>
            <Button type="button" variant="outline-neutral" disabled={busy}
              onClick={() => setCancelOpen(false)}>Quay lại</Button>
          </div>
        </form>}
      </section>
      <div className="order-layout">
        <section className="order-card">
          <h2>Sản phẩm</h2>
          <ul className="order-lines">{detail.items.map(item => <li key={item.productId}>
            <span>{item.name} <small>× {item.quantity}</small></span>
            <strong>{orderMoney(item.unitPrice * item.quantity)}</strong>
          </li>)}</ul>
          <dl className="order-totals">
            <dt>Tạm tính</dt><dd>{orderMoney(detail.subtotal)}</dd>
            {detail.voucherDiscount > 0 && (
              <>
                <dt style={{ color: '#047857' }}>Giảm giá{detail.voucherCode ? ` (${detail.voucherCode})` : ''}</dt>
                <dd style={{ color: '#047857' }}>−{orderMoney(detail.voucherDiscount)}</dd>
              </>
            )}
            <dt>Phí vận chuyển</dt><dd>{detail.shippingFee === 0 ? 'Miễn phí' : orderMoney(detail.shippingFee)}</dd>
            <dt>Tổng thanh toán</dt><dd>{orderMoney(order.totalAmount)}</dd>
          </dl>
        </section>
        <section className="order-card">
          <h2>Người nhận</h2>
          <dl className="order-totals">
            <dt>Họ tên</dt><dd>{detail.recipientName}</dd>
            <dt>Điện thoại</dt><dd>{detail.recipientPhone}</dd>
            <dt>Địa chỉ</dt><dd>{detail.shippingAddress}</dd>
          </dl>
        </section>
      </div>
    </>}
  </main></>;
}
