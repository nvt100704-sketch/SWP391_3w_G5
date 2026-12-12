import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer
      style={{
        backgroundColor: 'var(--color-card-bg)',
        borderTop: '1px solid var(--color-border-subtle)',
        marginTop: 'auto',
      }}
    >
      <div
        style={{
          maxWidth: '1240px',
          margin: '0 auto',
          padding: '20px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <Link
          to="/"
          style={{
            fontFamily: 'var(--font-brand)',
            fontSize: '18px',
            fontWeight: 700,
            color: 'var(--color-brand-teal)',
            textDecoration: 'none',
          }}
        >
          BookStore
        </Link>

        <nav style={{ display: 'flex', alignItems: 'center', gap: '20px', fontSize: '13px' }}>
          <Link to="/" style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
            Sản phẩm
          </Link>
          <Link to="/login" style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
            Đăng nhập
          </Link>
          <Link to="/register" style={{ color: 'var(--color-text-secondary)', textDecoration: 'none' }}>
            Đăng ký
          </Link>
        </nav>

        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          © 2026 BookStore
        </span>
      </div>
    </footer>
  );
};
