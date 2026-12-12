import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProductListItem } from '../api/productApi';

interface ProductCardProps {
  product: ProductListItem;
}

const formatVnd = (price: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(price)} ₫`;

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);

  const isOutOfStock = product.status === 'OUT_OF_STOCK' || product.availableStock <= 0;

  return (
    <article
      className="bs-product-card"
      onClick={() => navigate(`/products/${product.productId}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/products/${product.productId}`);
        }
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '3 / 4',
          borderRadius: '6px',
          overflow: 'hidden',
          backgroundColor: '#F3F4F6',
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
              objectFit: 'cover',
              opacity: isOutOfStock ? 0.65 : 1,
            }}
          />
        ) : (
          <div
            style={{
              padding: '12px',
              textAlign: 'center',
              color: 'var(--color-text-muted)',
              fontSize: '12px',
            }}
          >
            {product.name}
          </div>
        )}

        {isOutOfStock && (
          <span
            style={{
              position: 'absolute',
              top: '8px',
              left: '8px',
              padding: '3px 8px',
              borderRadius: '4px',
              backgroundColor: 'rgba(21, 28, 39, 0.8)',
              color: '#FFFFFF',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            Hết hàng
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span
          style={{
            padding: '2px 6px',
            borderRadius: '4px',
            backgroundColor: 'var(--color-accent-lime)',
            color: 'var(--color-brand-teal)',
            fontFamily: 'var(--font-brand)',
            fontSize: '11px',
            fontWeight: 600,
          }}
        >
          {product.categoryName}
        </span>
      </div>

      <h3
        className="bs-line-clamp-2"
        title={product.name}
        style={{
          margin: 0,
          fontFamily: 'var(--font-body)',
          fontSize: '14px',
          lineHeight: '20px',
          fontWeight: 500,
          color: 'var(--color-text-primary)',
          minHeight: '40px',
        }}
      >
        {product.name}
      </h3>

      <div
        style={{
          marginTop: 'auto',
          fontFamily: 'var(--font-brand)',
          fontSize: '16px',
          lineHeight: '22px',
          fontWeight: 700,
          color: 'var(--color-action-orange)',
        }}
      >
        {formatVnd(product.sellingPrice)}
      </div>
    </article>
  );
};
