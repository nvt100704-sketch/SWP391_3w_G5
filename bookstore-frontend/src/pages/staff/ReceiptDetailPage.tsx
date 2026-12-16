import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { dateTime, inventoryApi, money, Receipt, receiptLabels } from '../../api/inventoryApi';
import { productManagementError } from '../../api/productManagementApi';
import { authStorage } from '../../utils/authStorage';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';

type Decision = { quantity: string; reason: string };

export function ReceiptDetailPage({ review = false }: { review?: boolean }) {
  const { id = '' } = useParams();
  const { state, key } = useLocation();
  const navigate = useNavigate();
  const [receipt, setReceipt] = useState<Receipt>();
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const admin = authStorage.getUser()?.role === 'ADMIN';
  const base = admin ? '/admin/inventory/receipts' : '/staff/inventory/receipts';

  useEffect(() => {
    const controller = new AbortController();
    setReceipt(undefined);
    setError('');
    inventoryApi.detail(id, controller.signal).then(data => {
      setDecisions(Object.fromEntries(data.items.map(item =>
        [item.productId, { quantity: String(item.deliveredQuantity), reason: '' }])));
      setReceipt(data);
    }).catch(e => {
      if (!controller.signal.aborted) setError(productManagementError(e, 'Không tải được phiếu.'));
    });
    return () => controller.abort();
  }, [id, key]);

  const pending = receipt?.status === 'PENDING';
  const editing = admin && review && pending;
  const accepted = editing ? receipt?.items.reduce((sum, item) =>
    sum + Number(decisions[item.productId].quantity) * (item.unitCost || 0), 0) : receipt?.acceptedTotal;

  async function submit(cancel: boolean) {
    if (!receipt || busy || !pending) return;
    const items = receipt.items.map(item => {
      const { quantity, reason } = decisions[item.productId];
      return { productId: item.productId, acceptedQuantity: Number(quantity), rejectionReason: reason.trim() };
    });
    if (!cancel && items.some((item, index) => item.acceptedQuantity < receipt.items[index].deliveredQuantity && !item.rejectionReason)) {
      setError('Vui lòng nhập lý do cho từng sản phẩm trả lại.');
      return;
    }
    const action = cancel ? 'hủy phiếu' : items.every(i => i.acceptedQuantity === 0) ? 'từ chối toàn bộ phiếu' : 'xác nhận nhập kho';
    if (!window.confirm('Bạn muốn ' + action + ' PN' + id + '?')) return;
    setBusy(true);
    setError('');
    try {
      if (cancel) await inventoryApi.cancel(receipt.id);
      else await inventoryApi.review(receipt.id, items);
      navigate(base + '/' + id, { replace: true, state: { message: cancel ? 'Đã hủy phiếu.' : 'Đã xử lý phiếu nhập.' } });
    } catch (e) {
      setError(productManagementError(e, 'Không cập nhật được phiếu.'));
    } finally { setBusy(false); }
  }

  return <AdminLayout title={(editing ? 'Duyệt phiếu PN' : 'Chi tiết phiếu PN') + id}>
    <div className="bs-management">
      {!receipt && (error ? <Alert type="error" message={error} /> : <p>Đang tải phiếu...</p>)}
      {receipt && <form className="bs-management-card" onSubmit={e => { e.preventDefault(); if (editing) void submit(false); }}>
        {state?.message && <Alert type="success" message={state.message} />}
        <div className="bs-management-heading"><span className="bs-management-status" data-status={receipt.status}>{receiptLabels[receipt.status]}</span>
          {admin && pending && !review && <Link className="btn btn-md btn-primary" to="review">Duyệt phiếu</Link>}</div>
        <div className="bs-management-fields">
          <p>Người tạo: {receipt.creator}</p><p>Ngày lập: {dateTime(receipt.createdAt)}</p>
          <p>Nhà cung cấp: {receipt.supplierName || '—'}</p><p>Hóa đơn: {receipt.invoiceNumber || '—'}</p>
          {receipt.reviewer && <p>Người duyệt: {receipt.reviewer}</p>}
          {receipt.reviewedAt && <p>Ngày duyệt: {dateTime(receipt.reviewedAt)}</p>}
        </div>
        {receipt.note && <p>Ghi chú: {receipt.note}</p>}
        <div className="bs-management-table stock-lines"><table>
          <thead><tr><th>Sản phẩm</th><th>Đơn giá nhập</th><th>Số lượng được giao</th>
            <th>Số lượng đạt chuẩn nhập kho</th><th>Số lượng trả lại</th><th>Lý do trả lại</th><th>Giá trị hàng nhập</th></tr></thead>
          <tbody>{receipt.items.map(item => {
            const draft = decisions[item.productId];
            const count = editing ? Number(draft.quantity) : item.acceptedQuantity;
            const returned = count == null ? null : item.deliveredQuantity - count;
            const change = (patch: Partial<Decision>) => setDecisions(current =>
              ({ ...current, [item.productId]: { ...draft, ...patch } }));
            return <tr key={item.productId}>
              <td>{item.name}</td><td>{money(item.unitCost)}</td><td>{item.deliveredQuantity}</td>
              <td>{editing ? <input className="bs-input" aria-label={'Số lượng đạt chuẩn nhập kho của ' + item.name} required disabled={busy}
                type="number" min={0} max={item.deliveredQuantity} step={1} value={draft.quantity}
                onChange={e => change({ quantity: e.target.value })} /> : count ?? '—'}</td>
              <td>{returned ?? '—'}</td>
              <td>{editing && returned && returned > 0 ? <input className="bs-input stock-reason" required maxLength={500}
                aria-label={'Lý do trả ' + item.name} disabled={busy} value={draft.reason}
                onChange={e => change({ reason: e.target.value })} /> : item.rejectionReason || '—'}</td>
              <td>{money(count == null || item.unitCost == null ? null : count * item.unitCost)}</td>
            </tr>;
          })}</tbody>
        </table></div>
        <div className="stock-totals">
          <span>Tổng tiền ban đầu {money(receipt.expectedTotal)}</span>
          {accepted != null && receipt.expectedTotal != null && <>
            <span>Giá trị hàng trả lại {money(receipt.expectedTotal - accepted)}</span>
            <span>Tổng giá trị hàng nhập {money(accepted)}</span>
          </>}
        </div>
        {error && <Alert type="error" message={error} />}
        <div className="form-actions">
          <Link className="btn btn-md btn-outline-neutral" to={editing ? base + '/' + id : base}>Quay lại</Link>
          {!editing && receipt.canCancel && <Button type="button" variant="outline-danger" loading={busy} onClick={() => void submit(true)}>Hủy phiếu</Button>}
          {editing && <>
            <Button type="button" variant="outline-danger" disabled={busy} onClick={() =>
              setDecisions(Object.fromEntries(receipt.items.map(item => [item.productId, { quantity: '0', reason: decisions[item.productId].reason }])))}>
              Đặt tất cả về 0
            </Button>
            <Button type="submit" loading={busy}>{receipt.items.every(item => decisions[item.productId].quantity === '0') ? 'Xác nhận từ chối' : 'Xác nhận nhập kho'}</Button>
          </>}
        </div>
      </form>}
    </div>
  </AdminLayout>;
}
