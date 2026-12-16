import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { orderApi, OrderSummary } from '../api/orderApi';
import { productManagementError } from '../api/productManagementApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { orderDate, orderMoney, paymentLabels, paymentName } from './orderFormatting';
import { OrderStatusBadge } from '../components/OrderDetailSections';
import './OrderPages.css';

export function OrderHistoryPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.min(100_000, Math.max(0, Number.parseInt(params.get('page') ?? '', 10) || 0));
  const [history, setHistory] = useState<{ items: OrderSummary[]; page: number; totalPages: number }>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    orderApi.history(page, controller.signal).then(data => {
      if (!controller.signal.aborted) { setHistory(data); setError(''); }
    }).catch(err => {
      if (!controller.signal.aborted) setError(productManagementError(err, 'Không thể tải lịch sử đơn hàng.'));
    });
    return () => controller.abort();
  }, [page]);

  return <><Header /><main className="order-page">
    <h1>Đơn hàng của tôi</h1>
    {error && <Alert type="error" message={error} />}
    {!error && history?.page !== page && <p role="status">Đang tải đơn hàng...</p>}
    {!error && history?.page === page && <>
      {history.items.length === 0 && <div className="order-card">
        <p>{page === 0 ? 'Bạn chưa có đơn hàng.' : 'Trang này không có đơn hàng.'}</p>
        <Link className="order-link" to={page === 0 ? '/products' : '/orders'}>
          {page === 0 ? 'Tiếp tục mua sắm' : 'Về trang đầu'}
        </Link>
      </div>}
      <div className="order-stack">{history.items.map(order => <Link key={order.orderId} to={{ pathname: `/orders/${order.orderId}`, search: params.toString() }} className="order-card order-click-card" aria-label={`Chi tiết đơn hàng ${order.orderId}`}>
        <div className="order-heading"><h2>Đơn hàng #{order.orderId}</h2><OrderStatusBadge order={order} /></div>
        <div className="order-history-meta"><span>{orderDate(order.createdAt)}</span><span>{paymentName(order.paymentMethod)} · {paymentLabels[order.paymentStatus]}</span></div>
        <div className="order-heading order-history-bottom"><span>Tổng thanh toán</span><strong>{orderMoney(order.totalAmount)} <span aria-hidden="true"> →</span></strong></div>
      </Link>)}</div>
      {(history.totalPages > 1 || page > 0) && <nav className="order-row" aria-label="Phân trang đơn hàng">
        <Button variant="outline-neutral" size="sm" disabled={page === 0}
          onClick={() => setParams({ page: String(page - 1) })}>Trước</Button>
        <span>Trang {page + 1} / {Math.max(1, history.totalPages)}</span>
        <Button variant="outline-neutral" size="sm" disabled={page + 1 >= history.totalPages}
          onClick={() => setParams({ page: String(page + 1) })}>Sau</Button>
      </nav>}
    </>}
  </main></>;
}
