import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { ProductDetail, ProductListItem, productApi } from '../api/productApi';
import { cartApi } from '../api/cartApi';
import { productManagementError } from '../api/productManagementApi';
import { authStorage } from '../utils/authStorage';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { ProductCard } from '../components/ProductCard';
import { ProductReviewSection } from '../components/ProductReviewSection';
import { ProductVoucherSection } from '../components/ProductVoucherSection';
import { Alert } from '../components/Alert';

const formatVnd = (price: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(price)} ₫`;

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<ProductListItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [imgError, setImgError] = useState<boolean>(false);
  const [quantity, setQuantity] = useState<number>(1);
  const [quantityInput, setQuantityInput] = useState<string>('1');
  const [descExpanded, setDescExpanded] = useState<boolean>(false);
  const [cartNotice, setCartNotice] = useState<string>('');
  const [cartError, setCartError] = useState('');
  const [adding, setAdding] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!id || !/^\d+$/.test(id)) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setError('');
    setImgError(false);
    setQuantity(1);
    setQuantityInput('1');
    setDescExpanded(false);
    setCartNotice('');
    setCartError('');

    try {
      const detail = await productApi.getProductById(id);
      setProduct(detail);

      productApi
        .getProducts({ categoryId: detail.categoryId, page: 0, size: 5 })
        .then((res) => {
          setRelated(res.items.filter((item) => item.productId !== detail.productId).slice(0, 4));
        })
        .catch(() => setRelated([]));
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setNotFound(true);
      } else {
        setError('Không thể tải thông tin sản phẩm. Vui lòng thử lại.');
      }
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const isOutOfStock =
    !product || product.status !== 'ACTIVE' || product.availableStock <= 0;

  const addToCart = async (buyNow = false) => {
    if (!authStorage.getToken()) { navigate('/login'); return; }
    if (authStorage.getUser()?.role !== 'CUSTOMER') { setCartError('Chỉ khách hàng mới có thể thêm vào giỏ hàng.'); return; }
    if (!product || adding) return;
    setCartError('');
    setCartNotice('');
    setAdding(true);
    try {
      await cartApi.add(product.productId, quantity);
      if (buyNow) navigate('/cart');
      else setCartNotice('Đã thêm sản phẩm vào giỏ hàng.');
    } catch (reason) {
      setCartError(productManagementError(reason, 'Không thể thêm vào giỏ hàng.'));
    } finally { setAdding(false); }
  };

  const specs: Array<{ label: string; value: string }> = product
    ? [
      { label: 'Danh mục', value: product.categoryName },
      {
        label: 'Loại sản phẩm',
        value: product.productType === 'BOOK' ? 'Sách' : 'Văn phòng phẩm',
      },
      ...(product.authorName ? [{ label: 'Tác giả', value: product.authorName }] : []),
      ...(product.publisherName ? [{ label: 'Nhà xuất bản', value: product.publisherName }] : []),
      ...(product.brandName ? [{ label: 'Thương hiệu', value: product.brandName }] : []),
    ]
    : [];

  const descriptionText = product?.description?.trim() || '';
  const isLongDescription = descriptionText.length > 220 || descriptionText.includes('\n');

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
          flexWrap: 'wrap',
        }}
      >
        <Link to="/" style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
          Trang chủ
        </Link>
        {product && (
          <>
            <span>›</span>
            <Link
              to={`/products?categoryId=${product.categoryId}`}
              style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}
            >
              {product.categoryName}
            </Link>
            <span>›</span>
            <span style={{ color: 'var(--color-brand-teal)', fontWeight: 600 }}>
              {product.name}
            </span>
          </>
        )}
      </div>

      <main
        style={{
          maxWidth: '1240px',
          width: '100%',
          margin: '0 auto',
          padding: '0 16px 32px',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {loading ? (
          <div
            style={{
              backgroundColor: 'var(--color-card-bg)',
              borderRadius: '8px',
              padding: '24px',
              height: '420px',
            }}
          >
            <p role="status">Đang tải thông tin sản phẩm...</p>
          </div>
        ) : notFound ? (
          <section
            style={{
              backgroundColor: 'var(--color-card-bg)',
              borderRadius: '8px',
              padding: '48px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <h1 style={{ margin: 0, fontSize: '20px', color: 'var(--color-brand-teal)' }}>
              Không tìm thấy sản phẩm
            </h1>
            <button
              type="button"
              onClick={() => navigate('/products')}
              style={{
                padding: '10px 20px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: 'var(--color-action-orange)',
                color: '#FFFFFF',
                fontFamily: 'var(--font-brand)',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Quay lại danh sách sản phẩm
            </button>
          </section>
        ) : error ? (
          <section
            style={{
              backgroundColor: 'var(--color-card-bg)',
              borderRadius: '8px',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: '12px',
            }}
          >
            <Alert type="error" message={error} />
            <button
              type="button"
              onClick={fetchDetail}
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
          </section>
        ) : (
          product && (
            <>
              {/* Main Product Hero Card */}
              <section
                className="bs-detail-hero"
                style={{
                  backgroundColor: 'var(--color-card-bg)',
                  borderRadius: '8px',
                  padding: '24px',
                }}
              >
                {/* Left Column: Image Frame + Action CTAs */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div
                    style={{
                      width: '100%',
                      aspectRatio: '1 / 1',
                      borderRadius: '8px',
                      border: '1px solid var(--color-border-subtle)',
                      backgroundColor: '#FAFAFA',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {product.imageUrl && !imgError ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        onError={() => setImgError(true)}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'contain',
                          opacity: isOutOfStock ? 0.65 : 1,
                        }}
                      />
                    ) : (
                      <span style={{ padding: '16px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                        {product.name}
                      </span>
                    )}
                  </div>

                  {/* Single Primary Thumbnail */}
                  {product.imageUrl && !imgError && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <div
                        style={{
                          width: '64px',
                          height: '64px',
                          borderRadius: '6px',
                          border: '2px solid var(--color-action-orange)',
                          overflow: 'hidden',
                          backgroundColor: '#FAFAFA',
                        }}
                      >
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Side-by-side CTAs */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <button
                      type="button"
                      disabled={isOutOfStock || adding}
                      onClick={() => void addToCart()}
                      style={{
                        height: '44px',
                        borderRadius: '6px',
                        border: '1.5px solid var(--color-action-orange)',
                        backgroundColor: '#FFFFFF',
                        color: 'var(--color-action-orange)',
                        fontFamily: 'var(--font-brand)',
                        fontSize: '14px',
                        fontWeight: 600,
                        cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                        opacity: isOutOfStock ? 0.5 : 1,
                      }}
                    >
                      Thêm vào giỏ hàng
                    </button>
                    <button
                      type="button"
                      disabled={isOutOfStock || adding}
                      onClick={() => void addToCart(true)}
                      style={{
                        height: '44px',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: 'var(--color-action-orange)',
                        color: '#FFFFFF',
                        fontFamily: 'var(--font-brand)',
                        fontSize: '14px',
                        fontWeight: 600,
                        cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                        opacity: isOutOfStock ? 0.5 : 1,
                      }}
                    >
                      Mua ngay
                    </button>
                  </div>

                  {cartError && <Alert type="error" message={cartError} />}
                  {cartNotice && <Alert type="success" message={cartNotice} />}
                </div>

                {/* Right Column: Product Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: '4px',
                        backgroundColor: 'var(--color-accent-lime)',
                        color: 'var(--color-brand-teal)',
                        fontFamily: 'var(--font-brand)',
                        fontSize: '12px',
                        fontWeight: 700,
                      }}
                    >
                      {product.categoryName}
                    </span>
                  </div>

                  <h1
                    style={{
                      margin: 0,
                      fontFamily: 'var(--font-brand)',
                      fontSize: '22px',
                      lineHeight: '30px',
                      fontWeight: 700,
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    {product.name}
                  </h1>

                  {/* Compact Key Metadata Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: '8px 16px',
                      fontSize: '13px',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    {product.authorName && (
                      <div>
                        Tác giả: <strong style={{ color: 'var(--color-text-primary)' }}>{product.authorName}</strong>
                      </div>
                    )}
                    {product.publisherName && (
                      <div>
                        Nhà xuất bản: <strong style={{ color: 'var(--color-text-primary)' }}>{product.publisherName}</strong>
                      </div>
                    )}
                    {product.brandName && (
                      <div>
                        Thương hiệu: <strong style={{ color: 'var(--color-text-primary)' }}>{product.brandName}</strong>
                      </div>
                    )}
                  </div>

                  {/* Price Highlight Box */}
                  <div
                    style={{
                      backgroundColor: '#FAFAFA',
                      borderRadius: '8px',
                      padding: '16px',
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: '12px',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-brand)',
                        fontSize: '28px',
                        lineHeight: '34px',
                        fontWeight: 700,
                        color: 'var(--color-action-orange)',
                      }}
                    >
                      {formatVnd(product.sellingPrice)}
                    </span>
                  </div>

                  {/* Stock & Shipping */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                    <div>
                      Tình trạng:{' '}
                      {isOutOfStock ? (
                        <strong style={{ color: 'var(--color-error-text)' }}>Hết hàng</strong>
                      ) : (
                        <strong style={{ color: 'var(--color-brand-teal)' }}>
                          Còn hàng ({product.availableStock} sản phẩm)
                        </strong>
                      )}
                    </div>
                    <div style={{ color: 'var(--color-text-secondary)' }}>
                      Vận chuyển: Giao hàng tiêu chuẩn toàn quốc
                    </div>
                  </div>

                  {/* Quantity Stepper */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', paddingTop: '4px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      Số lượng:
                    </span>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        border: '1px solid var(--color-border-subtle)',
                        borderRadius: '6px',
                        overflow: 'hidden',
                        opacity: isOutOfStock ? 0.5 : 1,
                      }}
                    >
                      <button
                        type="button"
                        disabled={isOutOfStock || quantity <= 1}
                        onClick={() => {
                          const next = Math.max(1, quantity - 1);
                          setQuantity(next);
                          setQuantityInput(String(next));
                        }}
                        aria-label="Giảm số lượng"
                        style={{
                          width: '34px',
                          height: '34px',
                          border: 'none',
                          backgroundColor: '#FFFFFF',
                          cursor: isOutOfStock || quantity <= 1 ? 'not-allowed' : 'pointer',
                          fontSize: '16px',
                        }}
                      >
                        −
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label="Số lượng"
                        disabled={isOutOfStock}
                        value={isOutOfStock ? '0' : quantityInput}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '');
                          if (!digits) {
                            setQuantityInput('');
                            return;
                          }
                          const clamped = Math.min(product.availableStock, Math.max(1, Number(digits)));
                          setQuantity(clamped);
                          setQuantityInput(String(clamped));
                        }}
                        onBlur={() => {
                          if (!quantityInput) {
                            setQuantityInput(String(quantity));
                          }
                        }}
                        style={{
                          width: '48px',
                          height: '34px',
                          border: 'none',
                          borderLeft: '1px solid var(--color-border-subtle)',
                          borderRight: '1px solid var(--color-border-subtle)',
                          textAlign: 'center',
                          fontSize: '14px',
                          fontWeight: 600,
                          color: 'var(--color-text-primary)',
                          backgroundColor: '#FFFFFF',
                          outline: 'none',
                        }}
                      />
                      <button
                        type="button"
                        disabled={isOutOfStock || quantity >= product.availableStock}
                        onClick={() => {
                          const next = Math.min(product.availableStock, quantity + 1);
                          setQuantity(next);
                          setQuantityInput(String(next));
                        }}
                        aria-label="Tăng số lượng"
                        style={{
                          width: '34px',
                          height: '34px',
                          border: 'none',
                          backgroundColor: '#FFFFFF',
                          cursor:
                            isOutOfStock || quantity >= product.availableStock
                              ? 'not-allowed'
                              : 'pointer',
                          fontSize: '16px',
                        }}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* UC-15: Available Vouchers matching product price below Quantity */}
                  <ProductVoucherSection
                    orderAmount={product.sellingPrice * Math.max(1, quantity)}
                  />
                </div>
              </section>

              {/* Product Specifications Card */}
              <section
                style={{
                  backgroundColor: 'var(--color-card-bg)',
                  borderRadius: '8px',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-brand)',
                    fontSize: '16px',
                    fontWeight: 700,
                    color: 'var(--color-brand-teal)',
                  }}
                >
                  Thông tin chi tiết
                </h2>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <tbody>
                    {specs.map((row) => (
                      <tr key={row.label}>
                        <td
                          style={{
                            width: '200px',
                            padding: '8px 0',
                            color: 'var(--color-text-secondary)',
                          }}
                        >
                          {row.label}
                        </td>
                        <td style={{ padding: '8px 0', color: 'var(--color-text-primary)', fontWeight: 500 }}>
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              {/* Product Description Card */}
              {descriptionText && (
                <section
                  style={{
                    backgroundColor: 'var(--color-card-bg)',
                    borderRadius: '8px',
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <h2
                    style={{
                      margin: 0,
                      fontFamily: 'var(--font-brand)',
                      fontSize: '16px',
                      fontWeight: 700,
                      color: 'var(--color-brand-teal)',
                    }}
                  >
                    Mô tả sản phẩm
                  </h2>
                  <div
                    style={{
                      fontSize: '14px',
                      lineHeight: '22px',
                      color: 'var(--color-text-primary)',
                      whiteSpace: 'pre-line',
                      maxHeight: isLongDescription && !descExpanded ? '110px' : 'none',
                      overflow: 'hidden',
                    }}
                  >
                    {descriptionText}
                  </div>
                  {isLongDescription && (
                    <button
                      type="button"
                      onClick={() => setDescExpanded((prev) => !prev)}
                      style={{
                        alignSelf: 'center',
                        background: 'none',
                        border: 'none',
                        padding: '4px 12px',
                        fontFamily: 'var(--font-brand)',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--color-action-orange)',
                        cursor: 'pointer',
                      }}
                    >
                      {descExpanded ? 'Thu gọn ▴' : 'Xem thêm ▾'}
                    </button>
                  )}
                </section>
              )}

              {/* UC-14: Product Reviews & Customer Feedback */}
              <ProductReviewSection productId={product.productId} />

              {/* Related Products Section */}
              {related.length > 0 && (
                <section
                  style={{
                    backgroundColor: 'var(--color-card-bg)',
                    borderRadius: '8px',
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  <h2
                    style={{
                      margin: 0,
                      fontFamily: 'var(--font-brand)',
                      fontSize: '16px',
                      fontWeight: 700,
                      color: 'var(--color-brand-teal)',
                    }}
                  >
                    Sản phẩm cùng danh mục
                  </h2>
                  <div className="bs-product-grid">
                    {related.map((item) => (
                      <ProductCard key={item.productId} product={item} />
                    ))}
                  </div>
                </section>
              )}
            </>
          )
        )}
      </main>

      <Footer />
    </div>
  );
};
