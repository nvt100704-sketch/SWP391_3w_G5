import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PagedProductResponse, productApi, ProductSortOption } from '../api/productApi';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { ProductCard } from '../components/ProductCard';
import { Alert } from '../components/Alert';

const SIDEBAR_CATEGORIES = [
  'Tất cả sản phẩm',
  'Sách Văn Học',
  'Sách Kinh Tế',
  'Sách Kỹ Năng Sống',
  'Sách Thiếu Nhi',
  'Văn Phòng Phẩm',
];

const PAGE_SIZE = 12;

export const ProductPage: React.FC = () => {
  const [data, setData] = useState<PagedProductResponse | null>(null);
  const [page, setPage] = useState<number>(0);
  const [sort, setSort] = useState<ProductSortOption>('newest');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await productApi.getProducts({ page, size: PAGE_SIZE, sort });
      setData(response);
    } catch {
      setError('Không thể tải danh sách sản phẩm. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, [page, sort]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSort(e.target.value as ProductSortOption);
    setPage(0);
  };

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

      {/* Breadcrumb */}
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
        <Link to="/" style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
          Trang chủ
        </Link>
        <span>›</span>
        <span style={{ color: 'var(--color-brand-teal)', fontWeight: 600 }}>Tất cả sản phẩm</span>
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
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {SIDEBAR_CATEGORIES.map((category, idx) => (
                <li
                  key={category}
                  style={{
                    fontSize: '13px',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    backgroundColor: idx === 0 ? '#F4FFF8' : 'transparent',
                    color: idx === 0 ? 'var(--color-brand-teal)' : 'var(--color-text-primary)',
                    fontWeight: idx === 0 ? 600 : 400,
                  }}
                >
                  {category}
                </li>
              ))}
            </ul>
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
            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
              {data
                ? `Hiển thị ${data.items.length} / ${data.totalElements} sản phẩm`
                : 'Đang tải sản phẩm...'}
            </span>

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
              }}
            >
              Chưa có sản phẩm nào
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
