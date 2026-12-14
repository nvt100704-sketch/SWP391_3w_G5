import React, { useEffect, useState } from 'react';
import { inventoryApi, InventoryPage as InventoryResult } from '../../api/inventoryApi';
import { productManagementError, productStatusLabel } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';

export const InventoryPage: React.FC = () => {
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<InventoryResult>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    setError('');
    inventoryApi.list(keyword, page, controller.signal).then(setResult, (reason: unknown) => {
      if (!controller.signal.aborted) setError(productManagementError(reason, 'Không thể tải tồn kho.'));
    });
    return () => controller.abort();
  }, [keyword, page]);

  const search = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(0);
    setKeyword(String(new FormData(event.currentTarget).get('keyword') ?? '').trim());
  };

  return <AdminLayout title="Quản lý tồn kho">
    <div className="bs-management"><section className="bs-management-card">
      <div className="bs-management-heading"><h2>Danh sách tồn kho</h2></div>
      <form className="bs-management-toolbar" onSubmit={search}>
        <label className="bs-management-field">Tìm sản phẩm
          <input className="bs-input" name="keyword" type="search" maxLength={255} placeholder="Tên hoặc mã sản phẩm" />
        </label>
        <Button type="submit" style={{ width: 'auto' }}>Tìm kiếm</Button>
      </form>
      {error && <Alert type="error" message={error} />}
      {!result && !error && <p role="status">Đang tải tồn kho...</p>}
      {result && <>
        <p role="status">{result.totalElements} sản phẩm</p>
        {result.content.length === 0 ? <p>Không tìm thấy sản phẩm.</p> : <div className="bs-management-table"><table>
          <thead><tr><th>Mã</th><th>Sản phẩm</th><th>Tồn thực tế</th><th>Đã giữ</th><th>Khả dụng</th><th>Trạng thái</th></tr></thead>
          <tbody>{result.content.map(item => <tr key={item.productId}>
            <td>#{item.productId}</td><td>{item.name}</td><td>{item.onHandQuantity}</td><td>{item.reservedQuantity}</td>
            <td>{item.availableQuantity}</td><td>{productStatusLabel(item.status)}</td>
          </tr>)}</tbody>
        </table></div>}
        {result.totalPages > 1 && <nav className="bs-management-pagination" aria-label="Phân trang tồn kho">
          <Button variant="secondary" style={{ width: 'auto' }} disabled={page === 0} onClick={() => setPage(page - 1)}>Trước</Button>
          <span>Trang {page + 1} / {result.totalPages}</span>
          <Button variant="secondary" style={{ width: 'auto' }} disabled={page + 1 >= result.totalPages} onClick={() => setPage(page + 1)}>Sau</Button>
        </nav>}
      </>}
    </section></div>
  </AdminLayout>;
};
