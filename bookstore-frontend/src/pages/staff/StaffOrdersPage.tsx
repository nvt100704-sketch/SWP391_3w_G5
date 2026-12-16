import React, { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ManagedOrderPage, orderManagementApi, OrderManagementRole } from '../../api/orderManagementApi';
import { productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { orderDate, orderMoney, orderStatusLabel, orderStatusLabels, paymentName } from '../orderFormatting';

export const StaffOrdersPage: React.FC<{ role: OrderManagementRole }> = ({ role }) => {
  const { search } = useLocation();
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
      <div className="bs-management">
        <section className="bs-management-card" aria-busy={loading}>
          <div className="bs-management-heading">
            <div>
              <h2>Danh sách đơn hàng</h2>
              {!loading && data && <p>{data.totalElements} đơn hàng</p>}
            </div>
            <Button variant="secondary" style={{ width: 'auto' }} disabled={loading}
              onClick={() => setRevision(value => value + 1)}>Làm mới</Button>
          </div>
          <form className="bs-management-toolbar" onSubmit={event => {
            event.preventDefault();
            applyFilters(draftKeyword, draftStatus);
          }}>
            <label className="bs-management-field">Tìm đơn hàng
              <input className="bs-input" maxLength={150} placeholder="Mã đơn, tên, số điện thoại"
                value={draftKeyword} onChange={event => setDraftKeyword(event.target.value)} />
            </label>
            <label className="bs-management-field">Trạng thái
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
          {loading ? <p role="status">Đang tải đơn hàng...</p> : data && (
            <>
              <div className="bs-management-table">
                <table>
                  <thead><tr><th>Mã đơn</th><th>Khách hàng / người nhận</th><th>Ngày đặt</th>
                    <th>Thanh toán</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead>
                  <tbody>
                    {data.items.map(({ order, customerName, recipientName, recipientPhone }) => (
                      <tr key={order.orderId}>
                        <td><Link className="bs-management-link" to={{ pathname: `/${role}/orders/${order.orderId}`, search }}>#{order.orderId}</Link></td>
                        <td><strong>{customerName}</strong><small>{recipientName} · {recipientPhone}</small></td>
                        <td>{orderDate(order.createdAt)}</td>
                        <td>{paymentName(order.paymentMethod)}</td>
                        <td>{orderMoney(order.totalAmount)}</td>
                        <td><span className="bs-management-status" data-status={order.status}>{orderStatusLabel(order)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!data.items.length && <p>{keyword || status ? "Không tìm thấy đơn hàng phù hợp." : "Không có đơn hàng."}</p>}
              <div className="bs-management-pagination">
                <Button variant="secondary" style={{ width: 'auto' }} disabled={page === 0}
                  onClick={() => setPage(page - 1)}>Trước</Button>
                <span>Trang {data.page + 1} / {Math.max(1, data.totalPages)}</span>
                <Button variant="secondary" style={{ width: 'auto' }} disabled={page + 1 >= data.totalPages}
                  onClick={() => setPage(page + 1)}>Sau</Button>
              </div>
            </>
          )}
        </section>
      </div>
    </AdminLayout>
  );
};
