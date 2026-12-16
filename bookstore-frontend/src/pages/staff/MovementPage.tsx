import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { dateTime, inventoryApi, Movement, Page } from '../../api/inventoryApi';
import { productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { StockPager } from './InventoryPage';

const types: Record<string, string> = {
  OPENING: 'Đầu kỳ', IMPORT: 'Nhập kho', RESERVE: 'Giữ hàng', RELEASE: 'Giải phóng hàng', EXPORT: 'Xuất kho',
};
const delta = (n: number) => n > 0 ? '+' + n : String(n);

export function MovementPage() {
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

  return <AdminLayout title="Lịch sử biến động kho">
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
        <label className="bs-management-field">Biến động<select className="bs-input" name="type" defaultValue={params.get('type') || ''}>
          <option value="">Tất cả</option>{Object.entries(types).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></label>
        {[['start','Từ ngày','date'],['end','Đến ngày','date'],['receiptId','Số phiếu','number'],['orderId','Mã đơn','number']].map(([name,label,type]) =>
          <label key={name} className="bs-management-field">{label}
            <input className="bs-input" name={name} type={type} min={type === 'number' ? 1 : undefined} defaultValue={params.get(name) || ''} />
          </label>)}
        <Button>Lọc</Button>
      </form>
      {error && <Alert type="error" message={error} />}
      {result && <>
        <p>{result.totalElements} biến động</p>
        <div className="bs-management-table"><table>
          <thead><tr><th>Thời điểm</th><th>Sản phẩm</th><th>Nghiệp vụ</th><th>Chứng từ</th><th>Thay đổi tồn</th><th>Thay đổi giữ</th><th>Tồn sau</th><th>Giữ sau</th><th>Khả dụng</th></tr></thead>
          <tbody>{result.content.map(row => <tr key={row.id}>
            <td>{dateTime(row.createdAt)}</td><td>#{row.productId} {row.name}</td><td>{types[row.movementType]}</td>
            <td>{row.receiptId ? <Link className="bs-management-link" to={'/admin/inventory/receipts/' + row.receiptId}>PN{row.receiptId}</Link>
              : row.orderId ? 'Đơn #' + row.orderId : '—'}</td>
            <td>{delta(row.onHandChange)}</td><td>{delta(row.reservedChange)}</td>
            <td>{row.onHandAfter}</td><td>{row.reservedAfter}</td><td>{row.onHandAfter - row.reservedAfter}</td>
          </tr>)}</tbody>
        </table></div>
        <StockPager page={page} pages={result.totalPages} change={n => {
          const next = new URLSearchParams(params);
          next.set('page', String(n));
          setParams(next);
        }} />
      </>}
    </section></div>
  </AdminLayout>;
}
