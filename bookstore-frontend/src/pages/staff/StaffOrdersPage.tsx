import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ManagedOrderPage, ManagedOrderRow, orderManagementApi, OrderManagementRole } from '../../api/orderManagementApi';
import { productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { OrderStatusBadge } from '../../components/OrderDetailSections';
import { OrderStatusEditor } from '../../components/OrderStatusEditor';
import '../OrderPages.css';
import { orderDate, orderMoney, orderStatusLabels, paymentLabels, paymentName } from '../orderFormatting';

export const StaffOrdersPage: React.FC<{ role: OrderManagementRole }> = ({ role }) => {
  const { search } = useLocation();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<ManagedOrderRow>();
  const [success, setSuccess] = useState('');
  const [params, setParams] = useSearchParams();
  const number = Number(params.get('page') ?? 0);
  const page = Number.isSafeInteger(number) ? Math.max(0, Math.min(number, 100000)) : 0;
  const keyword = params.get('keyword') ?? '';
  const status = params.get('status') ?? '';
  const [draftKeyword, setDraftKeyword] = useState(keyword);
  const [draftStatus, setDraftStatus] = useState(status);

  useEffect(() => {
    setDraftKeyword(keyword);
    setDraftStatus(status);
  }, [keyword, status]);

  const setPage = (value: number) => {
    setParams(current => {
      const next = new URLSearchParams(current);
      next.set('page', String(value));
      return next;
    });
  };
  const applyFilters = (nextKeyword: string, nextStatus: string) => {
    const next = new URLSearchParams();
    if (nextKeyword.trim()) next.set('keyword', nextKeyword.trim());
    if (nextStatus) next.set('status', nextStatus);
    setParams(next);
    setRevision(value => value + 1);
  };
  const [data, setData] = useState<ManagedOrderPage>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    setLoading(true);
    setError('');
    orderManagementApi.list(role, { page, keyword, status }, request.signal).then(result => {
      if (request.signal.aborted) return;
      if (page > 0 && page >= result.totalPages) {
        setParams(current => {
          const next = new URLSearchParams(current);
          next.set('page', String(Math.max(0, result.totalPages - 1)));
          return next;
        }, { replace: true });
        return;
      }
      setData(result);
    }).catch(err => {
      if (!request.signal.aborted) {
        setData(undefined);
        setError(productManagementError(err, 'Không thể tải danh sách đơn hàng.'));
      }
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false);
    });
    return () => request.abort();
  }, [role, page, keyword, status, revision, setParams]);

  return (
    <AdminLayout title="Quản lý đơn hàng">
      <div className="order-management order-detail-shared">
        <section className="order-card" aria-busy={loading}>
          <div className="order-heading">
            <div>
              <h2>Danh sách đơn hàng</h2>
              {!loading && data && <p>{data.totalElements} đơn hàng</p>}
            </div>
            <Button variant="secondary" style={{ width: 'auto' }} disabled={loading}
              onClick={() => setRevision(value => value + 1)}>Làm mới</Button>
          </div>
          <form className="order-filter-toolbar" onSubmit={event => {
            event.preventDefault();
            applyFilters(draftKeyword, draftStatus);
          }}>
            <label className="order-field">Tìm đơn hàng
              <input className="bs-input" maxLength={150} placeholder="Mã đơn, tên, số điện thoại"
                value={draftKeyword} onChange={event => setDraftKeyword(event.target.value)} />
            </label>
            <label className="order-field">Trạng thái
              <select className="bs-input" value={draftStatus} onChange={event => setDraftStatus(event.target.value)}>
                <option value="">Tất cả trạng thái</option>
                {Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <Button type="submit" style={{ width: 'auto' }}>Tìm kiếm</Button>
            <Button type="button" variant="secondary" style={{ width: 'auto' }}
              onClick={() => { setDraftKeyword(''); setDraftStatus(''); applyFilters('', ''); }}>Đặt lại</Button>
          </form>
          {error && <Alert type="error" message={error} />}
          {success && <Alert type="success" message={success} />}
          {loading ? <p role="status">Đang tải đơn hàng...</p> : data && (
            <>
              <div className="order-management-table">
                <table>
                  <thead><tr><th>Mã đơn</th><th>Khách hàng / người nhận</th><th>Ngày đặt</th>
                    <th>Thanh toán</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead>
                  <tbody>
                    {data.items.map(row => {
                      const { order, customerName, recipientName, recipientPhone } = row;
                      const destination = { pathname: `/${role}/orders/${order.orderId}`, search };
                      return <tr key={order.orderId} className="order-click-row"
                        onClick={() => navigate(destination)}>
                        <td><Link className="order-link" to={destination} onClick={event => event.stopPropagation()} aria-label={`Chi tiết đơn hàng ${order.orderCode}`}>{order.orderCode}</Link></td>
                        <td><strong>{customerName}</strong><small>{recipientName} · {recipientPhone}</small></td>
                        <td>{orderDate(order.createdAt)}</td>
                        <td>{paymentName(order.paymentMethod)}<small>{paymentLabels[order.paymentStatus]}</small></td>
                        <td><strong>{orderMoney(order.totalAmount)}</strong></td>
                        <td><div className="order-status-actions"><OrderStatusBadge order={order} />
                          {!!row.allowedStatuses.length && <Button type="button" size="sm" variant="outline-brand"
                            aria-label={`Sửa trạng thái đơn ${order.orderCode}`} onClick={event => { event.stopPropagation(); setEditing(row); setSuccess(''); }}>Sửa</Button>}
                        </div></td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
              {!data.items.length && <p>{keyword || status ? "Không tìm thấy đơn hàng phù hợp." : "Không có đơn hàng."}</p>}
              <div className="order-row order-pagination">
                <Button variant="secondary" style={{ width: 'auto' }} disabled={page === 0}
                  onClick={() => setPage(page - 1)}>Trước</Button>
                <span>Trang {data.page + 1} / {Math.max(1, data.totalPages)}</span>
                <Button variant="secondary" style={{ width: 'auto' }} disabled={page + 1 >= data.totalPages}
                  onClick={() => setPage(page + 1)}>Sau</Button>
              </div>
            </>
          )}
        </section>
        {editing && <OrderStatusEditor role={role} order={editing.order} allowed={editing.allowedStatuses}
          onClose={() => setEditing(undefined)} onSaved={() => {
            setEditing(undefined); setSuccess('Đã cập nhật trạng thái đơn hàng.'); setRevision(value => value + 1);
          }} />}
      </div>
    </AdminLayout>
  );
};
