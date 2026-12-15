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

interface PriceRangeOption {
  id: string;
  label: string;
  minPrice?: number;
  maxPrice?: number;
}

const PRICE_RANGES: PriceRangeOption[] = [
  { id: 'under-100', label: 'Dưới 100.000 ₫', maxPrice: 100000 },
  { id: '100-200', label: '100.000 ₫ — 200.000 ₫', minPrice: 100000, maxPrice: 200000 },
  { id: 'over-200', label: 'Trên 200.000 ₫', minPrice: 200000 },
];

const VALID_SORTS: ProductSortOption[] = ['newest', 'price_asc', 'price_desc', 'name_asc'];

export const ProductPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawCategoryId = searchParams.get('categoryId');
  const parsedCategoryId =
    rawCategoryId && /^\d+$/.test(rawCategoryId) ? Number(rawCategoryId) : undefined;
  const hasInvalidCategoryParam = Boolean(rawCategoryId && parsedCategoryId === undefined);

  const keyword = searchParams.get('keyword')?.trim() || '';

  const rawMinPrice = searchParams.get('minPrice');
  const parsedMinPrice =
    rawMinPrice && /^\d+(\.\d+)?$/.test(rawMinPrice) ? Number(rawMinPrice) : undefined;

  const rawMaxPrice = searchParams.get('maxPrice');
  const parsedMaxPrice =
    rawMaxPrice && /^\d+(\.\d+)?$/.test(rawMaxPrice) ? Number(rawMaxPrice) : undefined;

  const inStock = searchParams.get('inStock') === 'true';

  const rawSort = searchParams.get('sort') as ProductSortOption | null;
  const sort: ProductSortOption = rawSort && VALID_SORTS.includes(rawSort) ? rawSort : 'newest';

  const rawPage = searchParams.get('page');
  const page = rawPage && /^\d+$/.test(rawPage) ? Number(rawPage) : 0;

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);
  const [data, setData] = useState<PagedProductResponse | null>(null);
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

  const updateParams = (updates: Record<string, string | undefined>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });
    if (resetPage) {
      next.delete('page');
    }
    setSearchParams(next);
  };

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
        minPrice: parsedMinPrice,
        maxPrice: parsedMaxPrice,
        inStock: inStock || undefined,
      });
      setData(response);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && (err.response?.status === 404 || err.response?.status === 400)) {
        setError(err.response.data?.message || 'Không thể tải danh sách sản phẩm.');
        setData(null);
      } else {
        setError('Không thể tải danh sách sản phẩm. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  }, [page, sort, parsedCategoryId, hasInvalidCategoryParam, keyword, parsedMinPrice, parsedMaxPrice, inStock]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSelectCategory = (categoryId?: number) => {
    updateParams({ categoryId: categoryId !== undefined ? String(categoryId) : undefined });
  };

  const handleSelectPriceRange = (range: PriceRangeOption) => {
    const isAlreadyActive =
      parsedMinPrice === range.minPrice && parsedMaxPrice === range.maxPrice;

    if (isAlreadyActive) {
      updateParams({ minPrice: undefined, maxPrice: undefined });
    } else {
      updateParams({
        minPrice: range.minPrice !== undefined ? String(range.minPrice) : undefined,
        maxPrice: range.maxPrice !== undefined ? String(range.maxPrice) : undefined,
      });
    }
  };

  const handleToggleInStock = () => {
    updateParams({ inStock: inStock ? undefined : 'true' });
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextSort = e.target.value as ProductSortOption;
    updateParams({ sort: nextSort === 'newest' ? undefined : nextSort });
  };

  const handlePageChange = (nextPage: number) => {
    updateParams({ page: nextPage <= 0 ? undefined : String(nextPage) }, false);
  };

  const handleClearKeyword = () => {
    updateParams({ keyword: undefined });
  };

  const handleResetAll = () => {
    setSearchParams({});
  };

  const hasActiveFilters = Boolean(
    parsedCategoryId !== undefined ||
      keyword ||
      parsedMinPrice !== undefined ||
      parsedMaxPrice !== undefined ||
      inStock
  );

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
          onClick={handleResetAll}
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

          {/* Price Range Filter */}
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {PRICE_RANGES.map((range) => {
                const isActive =
                  parsedMinPrice === range.minPrice && parsedMaxPrice === range.maxPrice;
                return (
                  <button
                    key={range.id}
                    type="button"
                    onClick={() => handleSelectPriceRange(range)}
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
                    }}
                  >
                    {range.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Availability Filter */}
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
              Tình trạng
            </h2>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
                color: inStock ? 'var(--color-action-orange)' : 'var(--color-text-primary)',
                fontWeight: inStock ? 600 : 400,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={inStock}
                onChange={handleToggleInStock}
                style={{ accentColor: 'var(--color-action-orange)', cursor: 'pointer' }}
              />
              <span>Chỉ hiện sản phẩm còn hàng</span>
            </label>
          </section>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetAll}
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border-subtle)',
                backgroundColor: '#FFFFFF',
                color: 'var(--color-action-orange)',
                fontFamily: 'var(--font-brand)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Xóa bộ lọc
            </button>
          )}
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
                <option value="price_asc">Giá: Thấp đến Cao</option>
                <option value="price_desc">Giá: Cao đến Thấp</option>
                <option value="name_asc">Tên: A đến Z</option>
              </select>
            </div>
          </div>

          {/* Content States */}
          {error ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'flex-start' }}>
              <Alert type="error" message={error} />
              <div style={{ display: 'flex', gap: '10px' }}>
                {hasActiveFilters || hasInvalidCategoryParam ? (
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
                    Xóa bộ lọc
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
                {hasActiveFilters
                  ? 'Không tìm thấy sản phẩm phù hợp với điều kiện lọc'
                  : 'Chưa có sản phẩm nào'}
              </span>
              {hasActiveFilters && (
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
                  Xóa bộ lọc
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
                    onClick={() => handlePageChange(data.page - 1)}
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
                        onClick={() => handlePageChange(idx)}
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
                    onClick={() => handlePageChange(data.page + 1)}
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
