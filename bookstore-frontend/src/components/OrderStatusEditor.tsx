import React, { useEffect, useRef, useState } from 'react';
import { OrderStatus, OrderSummary } from '../api/orderApi';
import { ManagedOrderDetail, OrderManagementRole, orderManagementApi } from '../api/orderManagementApi';
import { productManagementError } from '../api/productManagementApi';
import { Alert } from './Alert';
import { Button } from './Button';

const actionLabels: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'Xác nhận', CANCELED: 'Hủy đơn', SHIPPING: 'Đang giao', DELIVERED: 'Đã giao',
};

export function OrderStatusEditor({ role, order, allowed, onSaved }: {
  role: OrderManagementRole;
  order: OrderSummary;
  allowed: OrderStatus[];
  onSaved: (result: ManagedOrderDetail) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);
  const [target, setTarget] = useState<OrderStatus>();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const el = dialog.current;
    if (target && el && !el.open) el.showModal();
    return () => { el?.close(); };
  }, [target]);
  const close = () => { if (!busyRef.current) { setTarget(undefined); setError(''); setReason(''); } };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!target || busyRef.current || !allowed.includes(target) || (target === 'CANCELED' && !reason.trim())) return;
    busyRef.current = true; setBusy(true); setError('');
    try {
      const result = await orderManagementApi.updateStatus(role, String(order.orderId), order.status, target, reason.trim());
      setTarget(undefined); setReason('');
      onSaved(result);
    } catch (err) {
      setError(productManagementError(err, 'Không thể cập nhật trạng thái. Vui lòng tải lại đơn hàng.'));
    } finally {
      busyRef.current = false; setBusy(false);
    }
  };
  const available = allowed.filter(status => actionLabels[status]);
  const actionName = (status: OrderStatus) => status === 'CANCELED'
    ? 'Hủy đơn ' + order.orderCode : actionLabels[status] + ' đơn ' + order.orderCode;
  if (!available.length) return null;
  return <div className="order-inline-actions" onClick={event => event.stopPropagation()}>
    {available.map(status => <Button key={status} type="button" size="sm"
      variant={status === 'CANCELED' ? 'outline-neutral' : 'outline-brand'}
      className={status === 'CANCELED' ? 'order-cancel-button' : undefined}
      disabled={busy} aria-label={actionName(status)}
      onClick={() => { setTarget(status); setReason(''); setError(''); }}>{actionLabels[status]}</Button>)}
    {target && <dialog ref={dialog} className="order-edit-dialog" aria-label={actionName(target)}
      onClick={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); close(); }}>
      <form className="order-fields" onSubmit={save}>
        <div className="order-heading"><h2>{actionName(target)}</h2>
          <button type="button" className="order-close" aria-label="Đóng" disabled={busy} onClick={close}>×</button></div>
        {error && <Alert type="error" message={error}/>}
        {target === 'CANCELED' ? <label className="order-field">Lý do hủy
          <textarea className="bs-input" required maxLength={500} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} />
        </label> : <p>Bạn xác nhận cập nhật trạng thái đơn hàng?</p>}
        {target === 'DELIVERED' && order.paymentMethod === 'COD' &&
          <p className="order-muted">Chỉ xác nhận đã giao khi đã thu tiền COD. Thanh toán sẽ được ghi nhận là đã thanh toán.</p>}
        <div className="order-row order-edit-actions">
          <Button type="button" variant="outline-neutral" disabled={busy} onClick={close}>Quay lại</Button>
          <Button type="submit" loading={busy} disabled={target === 'CANCELED' && !reason.trim()}>{actionLabels[target]}</Button>
        </div>
      </form>
    </dialog>}
  </div>;
}
