import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  CategoryItem,
  PagedProductResponse,
  productApi,
  ProductSortOption,
} from '../api/productApi';
import { ApiErrorResponse } from '../api/axiosClient';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { ProductCard } from '../components/ProductCard';
import { Alert } from '../components/Alert';

const PAGE_SIZE = 12;

export const ProductPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawCategoryId = searchParams.get('categoryId');
  const parsedCategoryId =
    rawCategoryId && /^\d+$/.test(rawCategoryId) ? Number(rawCategoryId) : undefined;
  const hasInvalidCategoryParam = Boolean(rawCategoryId && parsedCategoryId === undefined);
  const keyword = searchParams.get('keyword')?.trim() || '';

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);
  const [data, setData] = useState<PagedProductResponse | null>(null);
  const [page, setPage] = useState<number>(0);
  const [sort, setSort] = useState<ProductSortOption>('newest');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    setCategoriesLoading(true);
    productApi
      .getCategories()
      .then(setCategories)
      .catch(() => {
        setCategories([]);
      })
      .finally(() => setCategoriesLoading(false));
  }, []);

  // Reset page to 0 whenever category or keyword changes via URL
  useEffect(() => {
    setPage(0);
  }, [rawCategoryId, keyword]);

  const fetchProducts = useCallback(async () => {
    if (hasInvalidCategoryParam) {
      setError('Danh mục không hợp lệ.');
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await productApi.getProducts({
        page,
        size: PAGE_SIZE,
        sort,
        categoryId: parsedCategoryId,
        keyword: keyword || undefined,
      });
      setData(response);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.status === 404) {
        setError(err.response.data?.message || 'Danh mục không tồn tại.');
        setData(null);
      } else {
        setError('Không thể tải danh sách sản phẩm. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  }, [page, sort, parsedCategoryId, hasInvalidCategoryParam, keyword]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSelectCategory = (categoryId?: number) => {
    setPage(0);
    const next: Record<string, string> = {};
    if (categoryId !== undefined) {
      next.categoryId = String(categoryId);
    }
    if (keyword) {
      next.keyword = keyword;
    }
    setSearchParams(next);
  };

  const handleClearKeyword = () => {
    setPage(0);
    if (parsedCategoryId !== undefined) {
      setSearchParams({ categoryId: String(parsedCategoryId) });
    } else {
      setSearchParams({});
    }
  };

  const handleResetAll = () => {
    setPage(0);
    setSearchParams({});
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSort(e.target.value as ProductSortOption);
    setPage(0);
  };

  const activeCategory = categories.find((c) => c.categoryId === parsedCategoryId);
  const breadcrumbLabel = keyword
    ? 'Kết quả tìm kiếm'
    : activeCategory
      ? activeCategory.name
      : 'Tất cả sản phẩm';

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#F0F0F0',
      }}
    >
      <Header />

      {/* Dynamic Breadcrumb */}
      <div
        style={{
          maxWidth: '1240px',
          width: '100%',
          margin: '0 auto',
          padding: '14px 16px',
          fontSize: '13px',
          color: 'var(--color-text-secondary)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <Link
          to="/"
          onClick={() => setPage(0)}
          style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}
        >
          Trang chủ
        </Link>
        <span>›</span>
        <span style={{ color: 'var(--color-brand-teal)', fontWeight: 600 }}>
          {breadcrumbLabel}
        </span>
      </div>

      {/* Two-Column Storefront Layout */}
      <main className="bs-store-layout" style={{ width: '100%', flex: 1 }}>
        {/* Left Sidebar (250px) */}
        <aside
          style={{
            backgroundColor: 'var(--color-card-bg)',
            borderRadius: '8px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          <section>
            <h2
              style={{
                margin: '0 0 12px',
                fontFamily: 'var(--font-brand)',
                fontSize: '14px',
                fontWeight: 700,
                color: 'var(--color-brand-teal)',
                textTransform: 'uppercase',
              }}
            >
              Danh mục sản phẩm
            </h2>

            {categoriesLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{
                      height: '32px',
                      borderRadius: '6px',
                      backgroundColor: '#F3F4F6',
                    }}
                  />
                ))}
              </div>
            ) : (
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <li>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(undefined)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      fontSize: '13px',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      borderLeft:
                        parsedCategoryId === undefined && !hasInvalidCategoryParam
                          ? '3px solid var(--color-action-orange)'
                          : '3px solid transparent',
                      backgroundColor:
                        parsedCategoryId === undefined && !hasInvalidCategoryParam
                          ? '#FFF5F0'
                          : 'transparent',
                      color:
                        parsedCategoryId === undefined && !hasInvalidCategoryParam
                          ? 'var(--color-action-orange)'
                          : 'var(--color-text-primary)',
                      fontWeight:
                        parsedCategoryId === undefined && !hasInvalidCategoryParam ? 700 : 400,
                      cursor: 'pointer',
                    }}
                  >
                    Tất cả sản phẩm
                  </button>
                </li>
                {categories.map((category) => {
                  const isActive = category.categoryId === parsedCategoryId;
                  return (
                    <li key={category.categoryId}>
                      <button
                        type="button"
                        onClick={() => handleSelectCategory(category.categoryId)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          fontSize: '13px',
                          padding: '8px 10px',
                          borderRadius: '6px',
                          border: 'none',
                          borderLeft: isActive
                            ? '3px solid var(--color-action-orange)'
                            : '3px solid transparent',
                          backgroundColor: isActive ? '#FFF5F0' : 'transparent',
                          color: isActive
                            ? 'var(--color-action-orange)'
                            : 'var(--color-text-primary)',
                          fontWeight: isActive ? 700 : 400,
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <span>{category.name}</span>
                        <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                          {category.productCount}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: '16px' }}>
            <h2
              style={{
                margin: '0 0 10px',
                fontFamily: 'var(--font-brand)',
                fontSize: '14px',
                fontWeight: 700,
                color: 'var(--color-brand-teal)',
                textTransform: 'uppercase',
              }}
            >
              Khoảng giá
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
              <span>Dưới 100.000 ₫</span>
              <span>100.000 ₫ — 200.000 ₫</span>
              <span>Trên 200.000 ₫</span>
            </div>
          </section>
        </aside>

        {/* Right Main Content */}
        <section
          style={{
            backgroundColor: 'var(--color-card-bg)',
            borderRadius: '8px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* Top Utility Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              paddingBottom: '12px',
              borderBottom: '1px solid var(--color-border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                {keyword && data
                  ? `Kết quả tìm kiếm cho "${keyword}" (${data.totalElements} sản phẩm)`
                  : data
                    ? `Hiển thị ${data.items.length} / ${data.totalElements} sản phẩm`
                    : loading
                      ? 'Đang tải sản phẩm...'
                      : '0 sản phẩm'}
              </span>
              {keyword && (
                <button
                  type="button"
                  onClick={handleClearKeyword}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    fontFamily: 'var(--font-brand)',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: 'var(--color-action-orange)',
                    cursor: 'pointer',
                  }}
                >
                  Xóa tìm kiếm
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label
                htmlFor="product-sort"
                style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}
              >
                Sắp xếp:
              </label>
              <select
                id="product-sort"
                value={sort}
                onChange={handleSortChange}
                style={{
                  height: '36px',
                  padding: '0 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border-subtle)',
                  backgroundColor: 'var(--color-card-bg)',
                  fontSize: '13px',
                  color: 'var(--color-text-primary)',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                <option value="newest">Mới nhất</option>
                <option value="price_asc">Giá tăng dần</option>
                <option value="price_desc">Giá giảm dần</option>
              </select>
            </div>
          </div>

          {/* Content States */}
          {error ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'flex-start' }}>
              <Alert type="error" message={error} />
              <div style={{ display: 'flex', gap: '10px' }}>
                {parsedCategoryId !== undefined || hasInvalidCategoryParam ? (
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(undefined)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: 'var(--color-action-orange)',
                      color: '#FFFFFF',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Xem tất cả sản phẩm
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={fetchProducts}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: 'var(--color-action-orange)',
                      color: '#FFFFFF',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Thử lại
                  </button>
                )}
              </div>
            </div>
          ) : loading ? (
            <div className="bs-product-grid">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  style={{
                    height: '290px',
                    borderRadius: '8px',
                    backgroundColor: '#F3F4F6',
                    border: '1px solid var(--color-border-subtle)',
                  }}
                />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div
              style={{
                padding: '48px 16px',
                textAlign: 'center',
                color: 'var(--color-text-secondary)',
                fontSize: '14px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <span>
                {keyword
                  ? `Không tìm thấy sản phẩm nào phù hợp với từ khóa "${keyword}"`
                  : parsedCategoryId !== undefined
                    ? 'Chưa có sản phẩm nào trong danh mục này'
                    : 'Chưa có sản phẩm nào'}
              </span>
              {(keyword || parsedCategoryId !== undefined) && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: 'var(--color-action-orange)',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Xem tất cả sản phẩm
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="bs-product-grid">
                {data.items.map((product) => (
                  <ProductCard key={product.productId} product={product} />
                ))}
              </div>

              {/* Pagination Bar */}
              {data.totalPages > 1 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    paddingTop: '12px',
                    borderTop: '1px solid var(--color-border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    disabled={data.page <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    style={{
                      height: '36px',
                      padding: '0 12px',
                      borderRadius: '6px',
                      border: '1px solid var(--color-border-subtle)',
                      backgroundColor: 'var(--color-card-bg)',
                      color: data.page <= 0 ? 'var(--color-text-muted)' : 'var(--color-text-primary)',
                      cursor: data.page <= 0 ? 'not-allowed' : 'pointer',
                      fontSize: '13px',
                    }}
                  >
                    Trước
                  </button>

                  {Array.from({ length: data.totalPages }).map((_, idx) => {
                    const isActive = idx === data.page;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPage(idx)}
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '6px',
                          border: isActive ? 'none' : '1px solid var(--color-border-subtle)',
                          backgroundColor: isActive ? 'var(--color-action-orange)' : 'var(--color-card-bg)',
                          color: isActive ? '#FFFFFF' : 'var(--color-text-primary)',
                          fontWeight: isActive ? 700 : 500,
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={data.page >= data.totalPages - 1}
                    onClick={() => setPage((p) => Math.min(data.totalPages - 1, p + 1))}
                    style={{
                      height: '36px',
                      padding: '0 12px',
                      borderRadius: '6px',
                      border: '1px solid var(--color-border-subtle)',
                      backgroundColor: 'var(--color-card-bg)',
                      color:
                        data.page >= data.totalPages - 1
                          ? 'var(--color-text-muted)'
                          : 'var(--color-text-primary)',
                      cursor: data.page >= data.totalPages - 1 ? 'not-allowed' : 'pointer',
                      fontSize: '13px',
                    }}
                  >
                    Sau
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
};
