import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { dateTime, inventoryApi, money, Page, Receipt, receiptLabels } from '../../api/inventoryApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Button } from '../../components/Button';
import { Alert } from '../../components/Alert';
import { authStorage } from '../../utils/authStorage';
import { StockPager } from './InventoryPage';
import { productManagementError } from '../../api/productManagementApi';

export function ReceiptListPage() {
  const admin = authStorage.getUser()?.role === 'ADMIN';
  const [params, setParams] = useSearchParams();
  const keyword = params.get('keyword') || '';
  const status = params.get('status') || '';
  const page = Math.max(0, parseInt(params.get('page') || '0', 10) || 0);
  const [result, setResult] = useState<Page<Receipt>>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    setError('');
    inventoryApi.receipts(keyword, status, page, controller.signal).then(setResult).catch(e => {
      if (!controller.signal.aborted) setError(productManagementError(e, 'Không tải được phiếu nhập.'));
    });
    return () => controller.abort();
  }, [keyword, status, page]);
  const title = admin ? 'Danh sách tất cả phiếu nhập' : 'Danh sách phiếu nhập';
  return <AdminLayout title={title}>
    <div className="bs-management"><section className="bs-management-card">
      <div className="bs-management-toolbar-row">
        <form className="bs-management-toolbar" key={keyword + status} onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setParams({ keyword: String(data.get('keyword')).trim(), status: String(data.get('status')) });
      }}>
        <label className="bs-management-field">Tìm phiếu<input className="bs-input" name="keyword" defaultValue={keyword} placeholder="Mã phiếu hoặc ghi chú" /></label>
        <label className="bs-management-field">Trạng thái<select className="bs-input" name="status" defaultValue={status}>
          <option value="">Tất cả</option>{Object.entries(receiptLabels).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </select></label>
        <Button>Tìm kiếm</Button>
      </form>
      <div className="bs-management-toolbar-action">
        <Link className="btn btn-primary btn-md" to="new">+ Tạo phiếu nhập</Link>
      </div>
      </div>
      {error && <Alert type="error" message={error} />}
      {!result && !error && <p role="status">Đang tải...</p>}
      {result && !result.totalElements && <p>Không tìm thấy phiếu nhập.</p>}
      {result && result.totalElements > 0 && <>
        <div className="bs-management-table"><table>
          <thead><tr><th>Phiếu</th><th>Ngày lập</th>{admin && <th>Người tạo</th>}<th>Tổng tiền ban đầu</th><th>Tổng tiền sau duyệt</th><th>Trạng thái</th><th>Chi tiết</th></tr></thead>
          <tbody>{result.content.map(row => <tr key={row.id}>
            <td>PN{row.id}</td><td>{dateTime(row.createdAt)}</td>{admin && <td>{row.creator}</td>}
            <td>{money(row.expectedTotal)}</td><td>{money(row.acceptedTotal)}</td>
            <td><span className="bs-management-status" data-status={row.status}>{receiptLabels[row.status]}</span></td>
            <td><Link className="btn btn-outline-brand btn-sm" to={String(row.id)}>Xem</Link></td>
          </tr>)}</tbody>
        </table></div>
        <StockPager page={page} pages={result.totalPages} change={n => setParams({ keyword, status, page: String(n) })} />
      </>}
    </section></div>
  </AdminLayout>;
}
