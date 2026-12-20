import React, { useState } from 'react';
import { OrderDetail, OrderLine, OrderSummary } from '../api/orderApi';
import { orderDate, orderMoney, orderStatusLabel, visibleOrderStatus, paymentLabels, paymentName } from '../pages/orderFormatting';
import '../pages/OrderPages.css';

export function OrderStatusBadge({ order }: { order: OrderSummary }) {
  return <span className="order-status" data-status={visibleOrderStatus(order.status)}>{orderStatusLabel(order)}</span>;
}

export function OrderThumbnail({ item }: { item: OrderLine }) {
  const [failed, setFailed] = useState(false);
  return <div className="order-thumbnail">
    {item.imageUrl && !failed ? <img src={item.imageUrl} alt={item.name} loading="lazy" onError={() => setFailed(true)} />
      : <span aria-label="Không có ảnh sản phẩm" role="img">▤</span>}
  </div>;
}

function OrderProgress({ detail }: { detail: OrderDetail }) {
  const { order, confirmedAt, deliveredAt } = detail;
  const terminal = order.status === 'CANCELED' || order.status === 'PAYMENT_EXPIRED';
  const steps = [
    { label: 'Đã đặt hàng', date: order.createdAt },
    { label: 'Xác nhận', date: confirmedAt },
    { label: 'Đang giao', date: null },
    { label: 'Đã giao', date: deliveredAt },
  ];
  // No shipping timestamp in the current schema, so do not invent one.
  const index = order.status === 'DELIVERED' ? 3 : order.status === 'SHIPPING' ? 2 :
    order.status === 'CONFIRMED' || confirmedAt ? 1 : 0;
  const icons = ['✓', '✓', '→', '✓'];
  return <div className="order-progress-wrap">
    <h2>Tiến trình đơn hàng</h2>
    <ol className="order-progress" aria-label="Tiến trình đơn hàng">
      {steps.map((step, i) => <li key={step.label} className={i <= index ? 'reached' : ''}
        aria-current={!terminal && i === index ? 'step' : undefined}>
        <span className="order-progress-dot">{i <= index ? icons[i] : i + 1}</span>
        <strong>{step.label}</strong>
        {step.date && <small>{orderDate(step.date)}</small>}
      </li>)}
    </ol>
    {terminal && <div className="order-terminal">
      <OrderStatusBadge order={order} />
      {detail.canceledAt && <span>{orderDate(detail.canceledAt)}</span>}
      {detail.cancelReason && <p>Lý do: {detail.cancelReason}</p>}
    </div>}
  </div>;
}

type Props = {
  detail: OrderDetail;
  actions?: React.ReactNode;
  statusAction?: React.ReactNode;
  footerLeft?: React.ReactNode;
  internal?: { customerCode: string; customerName: string; customerEmail: string; staffEmail: string | null };
};
export function OrderDetailSections({ detail, actions, statusAction, footerLeft, internal }: Props) {
  const { order, items } = detail;
  return <div className="order-detail-shared">
    <section className="order-card order-overview">
      <div className="order-heading">
        <div><h1>Chi tiết đơn hàng {order.orderCode}</h1><p className="order-muted">Ngày đặt: {orderDate(order.createdAt)}</p></div>
        <div className="order-status-actions"><OrderStatusBadge order={order} />{statusAction}</div>
      </div>
      <OrderProgress detail={detail}/>
      {actions && <div className="order-detail-actions">{actions}</div>}
    </section>
    <div className="order-info-grid">
      <section className="order-card">
        <h2>Người nhận</h2>
        <dl className="order-info">
          <dt>Họ tên</dt><dd>{detail.recipientName}</dd>
          <dt>Điện thoại</dt><dd>{detail.recipientPhone}</dd>
          <dt>Địa chỉ giao hàng</dt><dd>{detail.shippingAddress}</dd>
        </dl>
      </section>
      <section className="order-card">
        <h2>Thanh toán</h2>
        <dl className="order-info">
          <dt>Phương thức</dt><dd>{paymentName(order.paymentMethod)}</dd>
          <dt>Trạng thái</dt><dd><span className="order-payment" data-payment={order.paymentStatus}>{paymentLabels[order.paymentStatus]}</span></dd>
          {order.status === 'PENDING_PAYMENT' && order.paymentExpiresAt &&
            <><dt>Hạn thanh toán</dt><dd>{orderDate(order.paymentExpiresAt)}</dd></>}
        </dl>
      </section>
    </div>
    {internal && <section className="order-card">
      <h2>Thông tin quản lý</h2>
      <dl className="order-info order-internal">
        <dt>Khách hàng</dt><dd>{internal.customerName} ({internal.customerCode})</dd>
        <dt>Email</dt><dd>{internal.customerEmail}</dd>
        <dt>Nhân viên phụ trách</dt><dd>{internal.staffEmail ?? 'Chưa phân công'}</dd>
      </dl>
    </section>}
    <section className="order-card">
      <div className="order-heading"><h2>Sản phẩm trong đơn hàng</h2><span className="order-muted">{items.reduce((n, i) => n+i.quantity, 0)} sản phẩm</span></div>
      <div className="order-product-table">
        <div className="order-product-head"><span>Sản phẩm</span><span>Đơn giá</span><span>Số lượng</span><span>Thành tiền</span></div>
        {items.map(item => <div className="order-product-row" key={item.productId}>
          <div className="order-product-name"><OrderThumbnail item={item}/>
            <div><strong>{item.name}</strong><small>Mã sản phẩm #{item.productId}</small></div>
          </div>
          <span className="order-line-value"><small>Đơn giá</small>{orderMoney(item.unitPrice)}</span>
          <span className="order-line-value"><small>Số lượng</small>{item.quantity}</span>
          <strong className="order-line-value"><small>Thành tiền</small>{orderMoney(item.unitPrice * item.quantity)}</strong>
        </div>)}
      </div>
      <div className={footerLeft ? 'order-card-footer' : 'order-card-footer order-card-footer--summary-only'}>
        {footerLeft && <div>{footerLeft}</div>}
        <dl className="order-totals order-summary">
          <dt>Tạm tính</dt><dd>{orderMoney(detail.subtotal)}</dd>
          <dt style={detail.voucherDiscount > 0 ? { color: '#047857' } : undefined}>
            Giảm giá{detail.voucherCode ? ` (${detail.voucherCode})` : ''}
          </dt>
          <dd style={detail.voucherDiscount > 0 ? { color: '#047857' } : undefined}>
            {detail.voucherDiscount > 0 ? `−${orderMoney(detail.voucherDiscount)}` : orderMoney(0)}
          </dd>
          <dt>Phí vận chuyển</dt><dd>{detail.shippingFee === 0 ? 'Miễn phí' : orderMoney(detail.shippingFee)}</dd>
          <dt className="order-grand-total">Tổng thanh toán</dt><dd className="order-grand-total">{orderMoney(order.totalAmount)}</dd>
        </dl>
      </div>
    </section>
  </div>;
}
