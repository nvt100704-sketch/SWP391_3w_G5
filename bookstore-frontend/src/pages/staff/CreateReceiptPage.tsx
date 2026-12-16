import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { inventoryApi, InventoryItem, money, Page } from '../../api/inventoryApi';
import { productManagementApi, productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { StockPager } from './InventoryPage';

const validCost = (value: string) => /^[1-9][0-9]{0,12}$/.test(value);
const cost = (value: string) => validCost(value) ? Number(value) : 0;

type Draft = { productId: number; name: string; quantity: string; cost: string };

export function CreateReceiptPage() {
  const [params] = useSearchParams();
  const product = params.get('product');
  const navigate = useNavigate();
  const [rows, setRows] = useState<Draft[]>([]);
  const [editingCost, setEditingCost] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState({ keyword: '', page: 0 });
  const [products, setProducts] = useState<Page<InventoryItem>>();

  function add({ productId, name }: Pick<Draft, 'productId' | 'name'>) {
    setRows(old => old.some(row => row.productId === productId) ? old :
      [...old, { productId, name, quantity: '1', cost: '' }]);
  }

  useEffect(() => {
    if (!product) return;
    const controller = new AbortController();
    productManagementApi.detail(product, controller.signal).then(add).catch(e => {
      if (!controller.signal.aborted) setError(productManagementError(e, 'Không tải được sản phẩm.'));
    });
    return () => controller.abort();
  }, [product]);

  useEffect(() => {
    const controller = new AbortController();
    setProducts(undefined);
    inventoryApi.list(query.keyword, query.page, controller.signal).then(setProducts).catch(e => {
      if (!controller.signal.aborted) setError(productManagementError(e, 'Không tải được danh sách.'));
    });
    return () => controller.abort();
  }, [query]);

  function change(id: number, patch: Partial<Draft>) {
    setRows(old => old.map(row => row.productId === id ? { ...row, ...patch } : row));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !rows.length || rows.some(row => !validCost(row.cost))) return;
    const data = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      const id = await inventoryApi.create({
        supplierName: String(data.get('supplier')).trim(), invoiceNumber: String(data.get('invoice')).trim(),
        note: String(data.get('note')).trim(),
        items: rows.map(row => ({ productId: row.productId, deliveredQuantity: Number(row.quantity), unitCost: Number(row.cost) })),
      });
      navigate('../' + id, { relative: 'path', replace: true, state: { message: 'Đã tạo phiếu chờ duyệt.' } });
    } catch (e) {
      setError(productManagementError(e, 'Không tạo được phiếu nhập.'));
      setSaving(false);
    }
  }

  return <AdminLayout title="Tạo phiếu nhập">
    <div className="bs-management bs-management-content">
      <section className="bs-management-card">
        <form className="bs-management-toolbar" onSubmit={e => {
          e.preventDefault();
          setQuery({ keyword: String(new FormData(e.currentTarget).get('search')).trim(), page: 0 });
        }}>
          <label className="bs-management-field">Chọn sản phẩm<input className="bs-input" name="search" placeholder="Tên hoặc mã sản phẩm" /></label>
          <Button>Tìm kiếm</Button>
        </form>
        <div className="stock-options">
          {products?.content.map(item => <Button key={item.productId} type="button" variant="outline-brand" size="sm"
            disabled={saving || rows.some(row => row.productId === item.productId)}
            onClick={() => add(item)}>+ #{item.productId} {item.name}</Button>)}
          {products?.totalElements === 0 && <span>Không tìm thấy sản phẩm.</span>}
        </div>
        <StockPager page={query.page} pages={products?.totalPages || 0} change={page => setQuery({ ...query, page })} />
      </section>
      <form className="bs-management-card" onSubmit={submit}>
        <fieldset className="bs-management-fields" disabled={saving}>
          <label className="bs-management-field">Nhà cung cấp<input className="bs-input" name="supplier" maxLength={200} /></label>
          <label className="bs-management-field">Mã hóa đơn<input className="bs-input" name="invoice" maxLength={100} /></label>
        </fieldset>
        {!rows.length ? <p>Chọn ít nhất một sản phẩm để lập phiếu.</p> :
          <div className="bs-management-table stock-lines"><table>
            <thead><tr><th>Sản phẩm</th><th>Số lượng được giao</th><th>Đơn giá nhập (₫)</th><th>Thành tiền</th><th>Thao tác</th></tr></thead>
            <tbody>{rows.map(row => <tr key={row.productId}>
              <td>{row.name}</td>
              <td><input className="bs-input" type="number" aria-label={'Số lượng được giao ' + row.name} min="1" max="2147483647" step="1"
                required disabled={saving} value={row.quantity} onChange={e => change(row.productId, { quantity: e.target.value })} /></td>
              <td><input className="bs-input" type="text" inputMode="numeric" aria-label={'Đơn giá nhập ' + row.name}
                required disabled={saving} value={editingCost === row.productId || !validCost(row.cost) ? row.cost : Number(row.cost).toLocaleString('vi-VN')}
                onFocus={() => setEditingCost(row.productId)} onBlur={() => setEditingCost(undefined)}
                onChange={e => change(row.productId, { cost: e.target.value })} />
                {row.cost && !validCost(row.cost) && <small role="alert">Nhập số nguyên dương, tối đa 13 chữ số, không dùng dấu chấm hoặc dấu phẩy.</small>}</td>
              <td>{money(Number(row.quantity) * cost(row.cost))}</td>
              <td><Button type="button" size="sm" variant="outline-danger" disabled={saving}
                onClick={() => setRows(rows.filter(item => item.productId !== row.productId))}>Xóa</Button></td>
            </tr>)}</tbody>
          </table></div>}
        <label className="bs-management-field">Ghi chú<textarea className="bs-input" name="note" disabled={saving} /></label>
        <div className="stock-totals">Tổng tiền ban đầu {money(rows.reduce((sum, row) => sum + Number(row.quantity) * cost(row.cost), 0))}</div>
        {error && <Alert type="error" message={error} />}
        <div className="form-actions">
          <Link className="btn btn-outline-neutral btn-md" to=".." relative="path">Quay lại</Link>
          <Button type="submit" disabled={!rows.length || rows.some(row => !validCost(row.cost))} loading={saving}>Gửi phiếu nhập</Button>
        </div>
      </form>
    </div>
  </AdminLayout>;
}
