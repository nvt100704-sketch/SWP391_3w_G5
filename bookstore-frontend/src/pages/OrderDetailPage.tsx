import React, { useEffect, useState } from 'react';
import { Link, useParams, useLocation, useSearchParams } from 'react-router-dom';
import { orderApi, OrderDetail } from '../api/orderApi';
import { productManagementError } from '../api/productManagementApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { OrderDetailSections } from '../components/OrderDetailSections';
import { OrderFeedbackBox } from '../components/OrderFeedbackBox';
import './OrderPages.css';

export function OrderDetailPage() {
  const { id = '' } = useParams();
  return <OrderDetailContent key={id} id={id} />;
}

function OrderDetailContent({ id }: { id: string }) {
  const { search } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [detail, setDetail] = useState<OrderDetail>();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const order = detail?.order;
  const pending = order?.status === 'PENDING_PAYMENT';

  useEffect(() => {
    const paymentResult = searchParams.get('payment');
    if (!paymentResult) return;
    if (paymentResult === 'success') {
      setSuccess('Thanh toán VNPay thành công. Đơn hàng của bạn đã được xác nhận.');
    } else if (paymentResult === 'cancelled') {
      setError('Bạn đã hủy thanh toán VNPay. Bạn có thể thử thanh toán lại trước khi hết hạn.');
    } else if (paymentResult === 'failed') {
      setError('Thanh toán VNPay không thành công. Vui lòng thử lại hoặc hủy đơn để chọn phương thức khác.');
    } else if (paymentResult === 'invalid') {
      setError('Không thể xác thực kết quả thanh toán từ VNPay.');
    } else if (paymentResult === 'error') {
      setError('Có lỗi xảy ra khi xử lý kết quả thanh toán VNPay.');
    }
    const next = new URLSearchParams(searchParams);
    next.delete('payment');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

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

  return <div className="order-page">
    <div className="order-heading">
      <Link className="order-link" to={{ pathname: '/customer/orders', search }}>← Đơn hàng của tôi</Link>
      <Link className="order-link" to="/products">Tiếp tục mua sắm →</Link>
    </div>
    {error && <Alert type="error" message={error} />}
    {success && <Alert type="success" message={success} />}
    {!detail && !error && <p role="status">Đang tải đơn hàng...</p>}
    {detail && order && <>
      <OrderDetailSections
        detail={detail}
        footerLeft={order.status === 'DELIVERED' ? <OrderFeedbackBox items={detail.items} /> : undefined}
        actions={<>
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
      </>} />
    </>}
  </div>;
}
