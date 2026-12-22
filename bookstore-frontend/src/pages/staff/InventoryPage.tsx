import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { inventoryApi, InventoryItem, Page } from '../../api/inventoryApi';
import { productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';

export function StockPager({ page, pages, change }: { page: number; pages: number; change: (page: number) => void }) {
  if (pages <= 1) return null;
  return <nav className="bs-management-pagination" aria-label="Phân trang">
    <Button variant="outline-neutral" size="sm" disabled={page === 0} onClick={() => change(page - 1)}>Trước</Button>
    <span>Trang {page + 1} / {pages}</span>
    <Button variant="outline-neutral" size="sm" disabled={page + 1 >= pages} onClick={() => change(page + 1)}>Sau</Button>
  </nav>;
}

export function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const keyword = params.get('keyword') || '';
  const filter = params.get('filter') || 'ALL';
  const page = Math.max(0, parseInt(params.get('page') || '0', 10) || 0);
  const [result, setResult] = useState<Page<InventoryItem>>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setResult(undefined);
    inventoryApi.list(keyword, page, controller.signal, filter).then(setResult).catch(reason => {
      if (!controller.signal.aborted) setError(productManagementError(reason, 'Không thể tải tồn kho.'));
    });
    return () => controller.abort();
  }, [keyword, page, filter]);

  return <AdminLayout title="Tồn kho">
    <div className="bs-management"><section className="bs-management-card">
      <div className="bs-management-toolbar-row">
        <form key={keyword + filter} className="bs-management-toolbar" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setParams({ keyword: String(data.get('keyword')).trim(), filter: String(data.get('filter')) });
      }}>
        <label className="bs-management-field">Tìm sản phẩm<input className="bs-input" name="keyword" defaultValue={keyword} placeholder="Tên hoặc mã sản phẩm" /></label>
        <label className="bs-management-field">Tình trạng<select className="bs-input" name="filter" defaultValue={filter}>
          <option value="ALL">Tất cả</option><option value="STOCKED">Còn hàng</option>
          <option value="LOW">Sắp hết hàng (1–9)</option><option value="EMPTY">Hết hàng</option>
          <option value="INACTIVE">Ngừng bán</option>
        </select></label>
        <Button>Tìm kiếm</Button>
      </form>
      <div className="bs-management-toolbar-action">
        <Link className="btn btn-primary btn-md" to="receipts/new">+ Tạo phiếu nhập</Link>
      </div>
      </div>
      {error && <Alert type="error" message={error} />}
      {!result && !error && <p>Đang tải...</p>}
      {result && <>
        <p className="bs-management-count">{result.totalElements} sản phẩm</p>
        {result.content.length === 0 ? <p>Không tìm thấy sản phẩm trong kho.</p> : <>
        <div className="bs-management-table"><table>
          <thead><tr><th>Mã</th><th>Sản phẩm</th><th>Tồn kho</th><th>Đang giữ lại cho đơn hàng</th><th>Có thể bán</th><th>Tình trạng</th><th>Thao tác</th></tr></thead>
          <tbody>{result.content.map(item => {
            const level = item.status !== 'ACTIVE' ? 'off' : !item.availableQuantity ? 'empty' : item.availableQuantity < 10 ? 'low' : 'ok';
            return <tr key={item.productId}><td>#{item.productId}</td><td>{item.name}</td>
              <td>{item.onHandQuantity}</td><td>{item.reservedQuantity}</td><td>{item.availableQuantity}</td>
              <td><span className={'stock-label stock-' + level}>{{ off: 'Ngừng bán', low: 'Sắp hết hàng', empty: 'Hết hàng', ok: 'Còn hàng' }[level]}</span></td>
              <td><Link className="btn btn-outline-brand btn-sm" to={'receipts/new?product=' + item.productId}>+ Lập phiếu</Link></td>
            </tr>;
          })}</tbody>
        </table></div>
        <StockPager page={page} pages={result.totalPages} change={n => setParams({ keyword, filter, page: String(n) })} />
        </>}
      </>}
    </section></div>
  </AdminLayout>;
}
