import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ProductCategoryOption, productManagementApi, productManagementError, productStatuses, productStatusLabel } from '../api/productManagementApi';
import { PagedProductResponse, ProductListItem } from '../api/productApi';
import { Alert } from './Alert';
import { Button } from './Button';

const price = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 2 });

interface ManagedProductsListProps {
  role: 'admin' | 'staff';
  revision?: number;
  listAction?: React.ReactNode;
  rowAction?: (product: ProductListItem) => React.ReactNode;
}

export const ManagedProductsList: React.FC<ManagedProductsListProps> = ({ role, revision = 0, listAction, rowAction }) => {
  const [params, setParams] = useSearchParams();
  const page = Math.min(2147483647, Math.max(0, Number.parseInt(params.get('page') ?? '0', 10) || 0));
  const keyword = params.get('keyword') ?? '';
  const status = params.get('status') ?? '';
  const requestedCategory = Number(params.get('categoryId'));
  const categoryId = Number.isSafeInteger(requestedCategory) && requestedCategory > 0 ? requestedCategory : undefined;
  const categoryFilter = categoryId?.toString() ?? '';
  const [categoryDraft, setCategoryDraft] = useState(categoryFilter);
  const [categories, setCategories] = useState<ProductCategoryOption[]>([]);
  const [categoryError, setCategoryError] = useState('');
  const [result, setResult] = useState<{ key: string; data?: PagedProductResponse; error?: string }>();
  const queryKey = JSON.stringify([role, revision, params.toString()]);
  const data = result?.key === queryKey ? result.data : undefined;
  const error = result?.key === queryKey ? result.error : undefined;

  useEffect(() => setCategoryDraft(categoryFilter), [categoryFilter]);

  useEffect(() => {
    const controller = new AbortController();
    productManagementApi.listCategories(role, controller.signal).then(
      (response) => {
        if (controller.signal.aborted) return;
        setCategories(response);
        setCategoryError('');
      },
      (err) => {
        if (!controller.signal.aborted) {
          setCategoryError(productManagementError(err, 'Không thể tải bộ lọc danh mục.'));
        }
      },
    );
    return () => controller.abort();
  }, [role, revision]);

  useEffect(() => {
    const controller = new AbortController();
    productManagementApi.list(role, { keyword, status, categoryId, page }, controller.signal).then(
      (response) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(0, response.totalPages - 1);
        if (page > lastPage) {
          setParams((current) => {
            const next = new URLSearchParams(current);
            if (lastPage === 0) next.delete('page');
            else next.set('page', String(lastPage));
            return next;
          }, { replace: true });
        } else {
          setResult({ key: queryKey, data: response });
        }
      },
      (err) => {
        if (!controller.signal.aborted) {
          setResult({ key: queryKey, error: productManagementError(err, 'Không thể tải danh sách sản phẩm.') });
        }
      },
    );
    return () => controller.abort();
  }, [role, keyword, status, categoryId, page, queryKey, setParams]);

  const search = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    const term = String(fields.get('keyword') ?? '').trim();
    const filter = String(fields.get('status') ?? '');
    if (term) next.set('keyword', term);
    if (filter) next.set('status', filter);
    if (categoryDraft) next.set('categoryId', categoryDraft);
    setParams(next);
  };

  const changePage = (nextPage: number) => {
    const next = new URLSearchParams(params);
    next.set('page', String(nextPage));
    setParams(next);
  };

  return (
    <section className="bs-management-card" aria-label="Danh sách sản phẩm">
      {listAction && (
        <div className="bs-management-heading">
          <h2>Danh sách sản phẩm</h2>
          {listAction}
        </div>
      )}
      <form className="bs-management-toolbar" onSubmit={search} key={JSON.stringify([keyword, status, categoryFilter])}>
        <label className="bs-management-field">
          Tìm sản phẩm
          <input className="bs-input" name="keyword" type="search" placeholder="Nhập tên hoặc mã sản phẩm"
            defaultValue={keyword} maxLength={255} />
        </label>
        <label className="bs-management-field">
          Trạng thái
          <select className="bs-input" name="status" defaultValue={status}>
            <option value="">Tất cả trạng thái</option>
            {productStatuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="bs-management-field" style={{ minWidth: 0, maxWidth: '100%' }}>
          Danh mục
          <select className="bs-input" value={categoryDraft} onChange={(event) => setCategoryDraft(event.target.value)}>
            <option value="">Tất cả danh mục</option>
            {categoryDraft && !categories.some((category) => String(category.categoryId) === categoryDraft) && (
              <option value={categoryDraft}>Danh mục #{categoryDraft}</option>
            )}
            {categories.map((category) => (
              <option key={category.categoryId} value={category.categoryId}>{category.name}</option>
            ))}
          </select>
        </label>
        <Button type="submit" style={{ width: 'auto' }}>Tìm kiếm</Button>
      </form>
      {categoryError && <Alert type="error" message={categoryError} />}
      {error && <Alert type="error" message={error} />}
      {!data && !error && <p role="status">Đang tải danh sách sản phẩm...</p>}
      {data && (
        <>
          <p role="status">{data.totalElements} sản phẩm</p>
          {data.items.length === 0 ? <p>Không tìm thấy sản phẩm trên trang này.</p> : (
            <div className="bs-management-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Mã</th><th scope="col">Sản phẩm</th>
                    <th scope="col">Giá bán</th><th scope="col">Tồn khả dụng</th><th scope="col">Trạng thái</th>
                    {rowAction && <th scope="col">Thao tác</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((product) => (
                    <tr key={product.productId}>
                      <td>#{product.productId}</td>
                      <td>
                        {(
                          <Link className="bs-management-link"
                            to={{ pathname: `/staff/products/${product.productId}`, search: params.toString() }}>
                            {product.name}
                          </Link>
                        )}
                        <small>{product.categoryName}</small>
                      </td>
                      <td>{price.format(product.sellingPrice)}</td>
                      <td>{product.availableStock}</td>
                      <td><span className="bs-management-status" data-status={product.status}>{productStatusLabel(product.status)}</span></td>
                      {rowAction && <td>{rowAction(product)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(data.totalPages > 1 || page > 0) && (
            <nav className="bs-management-pagination" aria-label="Phân trang sản phẩm">
              <Button variant="secondary" style={{ width: 'auto' }} disabled={page === 0}
                onClick={() => changePage(page - 1)}>Trước</Button>
              <span>Trang {page + 1} / {Math.max(1, data.totalPages)}</span>
              <Button variant="secondary" style={{ width: 'auto' }} disabled={page + 1 >= data.totalPages}
                onClick={() => changePage(page + 1)}>Sau</Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
};
