import React, { useEffect, useRef, useState } from 'react';
import { OrderStatus, OrderSummary } from '../api/orderApi';
import { ManagedOrderDetail, OrderManagementRole, orderManagementApi } from '../api/orderManagementApi';
import { orderStatusLabel, orderStatusLabels } from '../pages/orderFormatting';
import { productManagementError } from '../api/productManagementApi';
import { Alert } from './Alert';
import { Button } from './Button';

export function OrderStatusEditor({ role, order, allowed, onClose, onSaved }: {
  role: OrderManagementRole;
  order: OrderSummary;
  allowed: OrderStatus[];
  onClose: () => void;
  onSaved: (result: ManagedOrderDetail) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState<OrderStatus | ''>('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => { el?.close(); };
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!target || busy || !allowed.includes(target) || (target === 'CANCELED' && !reason.trim())) return;
    setBusy(true); setError('');
    try {
      const result = await orderManagementApi.updateStatus(role, String(order.orderId), order.status, target, reason.trim());
      onSaved(result);
    } catch (err) {
      setError(productManagementError(err, 'Không thể cập nhật. Hãy đóng cửa sổ và làm mới đơn hàng.'));
      setBusy(false);
    }
  };
  return <dialog ref={dialog} className="order-edit-dialog" aria-labelledby="order-edit-title"
    onClick={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <form className="order-fields" onSubmit={save}>
      <div className="order-heading"><h2 id="order-edit-title">Sửa trạng thái đơn {order.orderCode}</h2>
        <button type="button" className="order-close" aria-label="Đóng" disabled={busy} onClick={onClose}>×</button></div>
      <p>Hiện tại: <strong>{orderStatusLabel(order)}</strong></p>
      {error && <Alert type="error" message={error} />}
      <label className="order-field">Trạng thái mới
        <select className="bs-input" value={target} disabled={busy} onChange={event => setTarget(event.target.value as OrderStatus | '')} required>
          <option value="">Chọn trạng thái</option>
          {allowed.map(status => <option key={status} value={status}>{orderStatusLabels[status]}</option>)}
        </select>
      </label>
      {target === 'CANCELED' && <label className="order-field">Lý do hủy
        <textarea className="bs-input" required maxLength={500} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} />
      </label>}
      {target === 'DELIVERED' && order.paymentMethod === 'COD' &&
        <p className="order-muted">Chỉ xác nhận đã giao khi đã thu tiền COD. Thanh toán sẽ được ghi nhận là đã thanh toán.</p>}
      <div className="order-row order-edit-actions">
        <Button type="button" variant="outline-neutral" disabled={busy} onClick={onClose}>Quay lại</Button>
        <Button type="submit" loading={busy} disabled={!target || (target === 'CANCELED' && !reason.trim())}>Lưu trạng thái</Button>
      </div>
    </form>
  </dialog>;
}
