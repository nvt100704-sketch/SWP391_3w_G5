import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { dateTime, inventoryApi, Movement, Page } from '../../api/inventoryApi';
import { productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { authStorage } from '../../utils/authStorage';
import { StockPager } from './InventoryPage';

const types: Record<string, string> = {
  OPENING: 'Tồn kho ban đầu', IMPORT: 'Nhập kho', RESERVE: 'Giữ hàng cho đơn', RELEASE: 'Hủy giữ hàng', EXPORT: 'Xuất kho',
};
function quantity(row: Movement) {
  if (row.movementType === 'OPENING') return row.onHandAfter;
  return Math.abs(row.onHandChange || row.reservedChange);
}

export function MovementPage() {
  const admin = authStorage.getUser()?.role === 'ADMIN';
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState<Page<Movement>>();
  const [error, setError] = useState('');
  const page = Number(params.get('page') || 0);
  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    setError('');
    inventoryApi.movements(params, controller.signal).then(setResult).catch(e => {
      if (!controller.signal.aborted) setError(productManagementError(e, 'Không tải được lịch sử kho.'));
    });
    return () => controller.abort();
  }, [params]);

  return <AdminLayout title="Lịch sử kho">
    <div className="bs-management"><section className="bs-management-card">
      <form className="bs-management-toolbar" key={params.toString()} onSubmit={event => {
        event.preventDefault();
        const next = new URLSearchParams();
        new FormData(event.currentTarget).forEach((v, k) => {
          if (String(v).trim()) next.set(k, String(v).trim());
        });
        setParams(next);
      }}>
        <label className="bs-management-field">Sản phẩm<input className="bs-input" name="keyword" defaultValue={params.get('keyword') || ''} placeholder="Tên hoặc mã" /></label>
        <label className="bs-management-field">Hoạt động<select className="bs-input" name="type" defaultValue={params.get('type') || ''}>
          <option value="">Tất cả</option>{Object.entries(types).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></label>
        {[['start','Từ ngày','date'],['end','Đến ngày','date'],['receiptId','Số phiếu','number'],['orderCode','Mã đơn','text']].filter(([, , type]) => admin || type === 'date').map(([name,label,type]) =>
          <label key={name} className="bs-management-field">{label}
            <input className="bs-input" name={name} type={type} min={type === 'number' ? 1 : undefined} inputMode={name === 'orderCode' ? 'numeric' : undefined} defaultValue={params.get(name) || ''} />
          </label>)}
        <Button>Lọc</Button>
      </form>
      {error && <Alert type="error" message={error} />}
      {!result && !error && <p role="status">Đang tải...</p>}
      {result && <>
        <p className="bs-management-count">{result.totalElements} hoạt động</p>
        {result.content.length === 0 ? <p>Không tìm thấy hoạt động kho.</p> : <>
        <div className="bs-management-table"><table>
          <thead><tr><th>Thời điểm</th><th>Sản phẩm</th><th>Hoạt động</th>{admin && <th>Phiếu nhập / Đơn hàng</th>}
            <th>Số lượng</th><th>Tồn kho</th><th>Đang giữ lại cho đơn hàng</th><th>Có thể bán</th></tr></thead>
          <tbody>{result.content.map(row => <tr key={row.id}>
            <td>{dateTime(row.createdAt)}</td><td>#{row.productId} {row.name}</td><td>{types[row.movementType]}</td>
            {admin && <td>{row.receiptId ? <Link className="bs-management-link" to={'/admin/inventory/receipts/' + row.receiptId}>PN{row.receiptId}</Link>
              : row.orderCode ? 'Đơn ' + row.orderCode : '—'}</td>}
            <td>{quantity(row)}</td>
            <td>{row.onHandAfter}</td><td>{row.reservedAfter}</td><td>{row.onHandAfter - row.reservedAfter}</td>
          </tr>)}</tbody>
        </table></div>
        <StockPager page={page} pages={result.totalPages} change={n => {
          const next = new URLSearchParams(params);
          next.set('page', String(n));
          setParams(next);
        }} />
        </>}
      </>}
    </section></div>
  </AdminLayout>;
}
