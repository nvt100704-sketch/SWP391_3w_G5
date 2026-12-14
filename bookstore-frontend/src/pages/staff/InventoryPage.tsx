import React, { useEffect, useRef, useState } from 'react';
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
  const [selected, setSelected] = useState<{ productId: number; name: string }>();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (selected && dialog && !dialog.open) dialog.showModal();
    if (!selected && dialog?.open) dialog.close();
  }, [selected]);

  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    setError('');
    inventoryApi.list(keyword, page, controller.signal).then(setResult, (reason: unknown) => {
      if (!controller.signal.aborted) setError(productManagementError(reason, 'Không thể tải tồn kho.'));
    });
    return () => controller.abort();
  }, [keyword, page, revision]);

  const search = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(0);
    setKeyword(String(new FormData(event.currentTarget).get('keyword') ?? '').trim());
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || saving) return;
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await inventoryApi.importStock(selected.productId, Number(fields.get('quantity')), String(fields.get('note') ?? '').trim());
      setNotice('Đã nhập kho. Trạng thái sản phẩm không tự thay đổi.');
      setSelected(undefined);
      setRevision(value => value + 1);
    } catch (reason) {
      setError(productManagementError(reason, 'Không thể nhập kho.'));
    } finally {
      setSaving(false);
    }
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
      {notice && <div style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 30 }}><Alert type="success" message={notice} /></div>}
      <dialog ref={dialogRef} aria-labelledby="import-title" onCancel={(event) => { event.preventDefault(); if (!saving) setSelected(undefined); }} style={{ width: 'min(460px, calc(100% - 32px))', padding: '24px', border: '1px solid var(--color-border-subtle)', borderRadius: '10px', boxShadow: '0 12px 48px #0003' }}>
      {selected && <form onSubmit={submit} style={{ display: 'grid', gap: '12px' }}>
        <h3 id="import-title">Nhập kho: {selected.name}</h3>
        {error && <Alert type="error" message={error} />}
        <label>Số lượng nhập <input className="bs-input" type="number" name="quantity" min="1" max="2147483647" step="1" required /></label>
        <label>Ghi chú <input className="bs-input" name="note" /></label>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Button type="submit" loading={saving} style={{ width: 'auto' }}>Lưu phiếu nhập</Button>
          <Button type="button" variant="secondary" disabled={saving} style={{ width: 'auto' }} onClick={() => setSelected(undefined)}>Hủy</Button>
        </div>
      </form>}
      </dialog>
      {error && !selected && <Alert type="error" message={error} />}
      {!result && !error && <p role="status">Đang tải tồn kho...</p>}
      {result && <>
        <p role="status">{result.totalElements} sản phẩm</p>
        {result.content.length === 0 ? <p>Không tìm thấy sản phẩm.</p> : <div className="bs-management-table"><table>
          <thead><tr><th>Mã</th><th>Sản phẩm</th><th>Tồn thực tế</th><th>Đã giữ</th><th>Khả dụng</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>{result.content.map(item => <tr key={item.productId}>
            <td>#{item.productId}</td><td>{item.name}</td><td>{item.onHandQuantity}</td><td>{item.reservedQuantity}</td>
            <td>{item.availableQuantity}</td><td>{productStatusLabel(item.status)}</td><td><Button type="button" variant="secondary" style={{ width: 'auto' }} onClick={() => { setSelected(item); setNotice(''); setError(''); }}>Nhập kho</Button></td>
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
