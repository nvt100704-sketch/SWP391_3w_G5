import React from 'react';
import { Link } from 'react-router-dom';

export const Header: React.FC = () => {
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        width: '100%',
        backgroundColor: 'var(--color-card-bg)',
        borderBottom: '1px solid var(--color-border-subtle)',
      }}
    >
      <div
        style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '0 32px',
          height: '64px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Link
          to="/"
          style={{
            fontFamily: 'var(--font-brand)',
            fontSize: '22px',
            lineHeight: '28px',
            letterSpacing: '-0.4px',
            fontWeight: 700,
            color: 'var(--color-brand-teal)',
            textDecoration: 'none',
          }}
        >
          BookStore
        </Link>
        <Link
          to="/"
          style={{
            fontFamily: 'var(--font-brand)',
            fontSize: '13px',
            lineHeight: '18px',
            fontWeight: 600,
            color: 'var(--color-text-primary)',
            textDecoration: 'none',
          }}
        >
          Trang chủ
        </Link>
      </div>
    </header>
  );
};
