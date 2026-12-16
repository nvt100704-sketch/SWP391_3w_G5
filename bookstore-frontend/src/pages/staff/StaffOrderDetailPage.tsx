import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ManagedOrderDetail, orderManagementApi, OrderManagementRole } from '../../api/orderManagementApi';
import { OrderStatus } from '../../api/orderApi';
import { productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { orderDate, orderMoney, orderStatusLabel, orderStatusLabels, paymentName } from '../orderFormatting';

const dateOrEmpty = (value: string | null) => value ? orderDate(value) : '—';
const paymentLabels = {
  PENDING: 'Chưa thanh toán', PAID: 'Đã thanh toán', FAILED: 'Thanh toán thất bại / đã hủy', EXPIRED: 'Hết hạn',
};

export const StaffOrderDetailPage: React.FC<{ role: OrderManagementRole }> = ({ role }) => {
  const { id = '' } = useParams();
  const { search } = useLocation();
  return (
    <AdminLayout title="Chi tiết đơn hàng">
      <div className="bs-management bs-management-detail-page">
        <Link className="bs-management-link" to={{ pathname: `/${role}/orders`, search }}>← Danh sách đơn hàng</Link>
        <OrderDetailPanel key={`${role}-${id}`} id={id} role={role} />
      </div>
    </AdminLayout>
  );
};

const OrderDetailPanel: React.FC<{ id: string; role: OrderManagementRole }> = ({ id, role }) => {
  const [data, setData] = useState<ManagedOrderDetail>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [target, setTarget] = useState<OrderStatus | ''>('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!/^[1-9]\d*$/.test(id)) {
      setError('Mã đơn hàng không hợp lệ.');
      setLoading(false);
      return;
    }
    const request = new AbortController();
    setLoading(true);
    setError('');
    setTarget('');
    setReason('');
    setUpdateError('');
    setSuccess('');
    orderManagementApi.detail(role, id, request.signal).then(result => {
      if (!request.signal.aborted) setData(result);
    }).catch(err => {
      if (!request.signal.aborted) {
        setData(undefined);
        setError(productManagementError(err, 'Không thể tải chi tiết đơn hàng.'));
      }
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false);
    });
    return () => request.abort();
  }, [id, role, revision]);

  const detail = data?.detail;
  const order = detail?.order;
  const updateStatus = async (event: React.FormEvent) => {
    event.preventDefault();
    if (role !== 'staff' || !order || !target || saving || !data?.allowedStatuses.includes(target)) return;
    if (target === 'CANCELED' && !reason.trim()) return;
    if (!window.confirm(`Cập nhật đơn #${order.orderId} sang "${orderStatusLabels[target]}"?`)) return;
    setSaving(true);
    setUpdateError('');
    setSuccess('');
    try {
      const updated = await orderManagementApi.updateStatus(id, order.status, target, reason.trim());
      setData(updated);
      setTarget('');
      setReason('');
      setSuccess('Đã cập nhật trạng thái đơn hàng.');
    } catch (err) {
      setUpdateError(productManagementError(err, 'Không thể cập nhật trạng thái. Vui lòng làm mới.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {error && <Alert type="error" message={error} />}
      {loading ? <section className="bs-management-card" role="status">Đang tải chi tiết...</section> :
        data && detail && order && (
        <>
          <section className="bs-management-card">
            <div className="bs-management-heading">
              <h2>Đơn hàng #{order.orderId}</h2>
              <span className="bs-management-status" data-status={order.status}>{orderStatusLabel(order)}</span>
              <Button variant="secondary" style={{ width: 'auto' }}
                disabled={saving} onClick={() => setRevision(value => value + 1)}>Làm mới</Button>
            </div>
            <div className="bs-management-detail">
              <dl>
                <dt>Khách hàng</dt><dd>{data.customerName} (#{data.customerId})</dd>
                <dt>Email</dt><dd>{data.customerEmail}</dd>
                <dt>Người nhận</dt><dd>{detail.recipientName}</dd>
                <dt>Số điện thoại</dt><dd>{detail.recipientPhone}</dd>
                <dt>Địa chỉ giao</dt><dd>{detail.shippingAddress}</dd>
                <dt>Nhân viên xử lý</dt><dd>{data.staffEmail || '—'}</dd>
              </dl>
              <dl>
                <dt>Phương thức</dt><dd>{paymentName(order.paymentMethod)}</dd>
                <dt>Thanh toán</dt><dd>{paymentLabels[order.paymentStatus]}</dd>
                <dt>Ngày tạo</dt><dd>{orderDate(order.createdAt)}</dd>
                <dt>Ngày đặt</dt><dd>{dateOrEmpty(data.placedAt)}</dd>
                <dt>Ngày xác nhận</dt><dd>{dateOrEmpty(detail.confirmedAt)}</dd>
                <dt>Ngày giao</dt><dd>{dateOrEmpty(detail.deliveredAt)}</dd>
                <dt>Ngày hủy</dt><dd>{dateOrEmpty(detail.canceledAt)}</dd>
                {detail.cancelReason && <><dt>Lý do hủy</dt><dd>{detail.cancelReason}</dd></>}
              </dl>
            </div>
          </section>
          {role === 'staff' && (
            <section className="bs-management-card">
              <h2>Xử lý đơn hàng</h2>
              {success && <Alert type="success" message={success} />}
              {updateError && <Alert type="error" message={updateError} />}
              {data.allowedStatuses.length ? (
                <form className="bs-management-form" onSubmit={updateStatus}>
                  <div className="bs-management-fields">
                    <label className="bs-management-field">Trạng thái mới
                      <select className="bs-input" required value={target} disabled={saving}
                        onChange={event => setTarget(event.target.value as OrderStatus | '')}>
                        <option value="">Chọn trạng thái</option>
                        {data.allowedStatuses.map(status => <option key={status} value={status}>{orderStatusLabels[status]}</option>)}
                      </select>
                    </label>
                    {target === 'CANCELED' && <label className="bs-management-field">Lý do hủy
                      <textarea className="bs-input" required maxLength={500} value={reason} disabled={saving}
                        onChange={event => setReason(event.target.value)} />
                    </label>}
                  </div>
                  {target === 'DELIVERED' && order.paymentMethod === 'COD' && <p>Chỉ xác nhận đã giao khi đã thu đủ tiền COD.</p>}
                  <div className="bs-management-actions">
                    <Button type="submit" style={{ width: 'auto' }} loading={saving}
                      disabled={!target || (target === 'CANCELED' && !reason.trim())}>Cập nhật trạng thái</Button>
                  </div>
                </form>
              ) : <p>Không có trạng thái nào được phép cập nhật thủ công cho đơn hàng này.</p>}
            </section>
          )}
          <section className="bs-management-card">
            <h2>Sản phẩm trong đơn</h2>
            <div className="bs-management-table">
              <table>
                <thead><tr><th>Sản phẩm</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead>
                <tbody>{detail.items.map(item => (
                  <tr key={item.productId}><td>{item.name}<small>#{item.productId}</small></td>
                    <td>{item.quantity}</td><td>{orderMoney(item.unitPrice)}</td>
                    <td>{orderMoney(item.unitPrice * item.quantity)}</td></tr>
                ))}</tbody>
              </table>
            </div>
            {!detail.items.length && <p>Đơn hàng không có sản phẩm.</p>}
            <div className="bs-management-detail">
              <dl>
                <dt>Tạm tính</dt><dd>{orderMoney(detail.subtotal)}</dd>
                <dt>Giảm giá</dt><dd>{orderMoney(data.voucherDiscount)}</dd>
                <dt>Phí giao</dt><dd>{orderMoney(detail.shippingFee)}</dd>
                <dt>Tổng tiền</dt><dd><strong>{orderMoney(order.totalAmount)}</strong></dd>
              </dl>
            </div>
          </section>
        </>
      )}
      {!loading && !data && <Button variant="secondary" style={{ width: 'auto' }}
        onClick={() => setRevision(value => value + 1)}>Thử lại</Button>}
    </>
  );
};
