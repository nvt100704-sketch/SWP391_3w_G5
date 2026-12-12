import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authStorage, AuthUser } from '../utils/authStorage';

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(() => authStorage.getUser());

  useEffect(() => {
    return authStorage.subscribe(() => {
      setUser(authStorage.getUser());
    });
  }, []);

  const handleLogout = () => {
    authStorage.clearSession();
    navigate('/login');
  };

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
          gap: '16px',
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

        <nav style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {user ? (
            <>
              <span
                style={{
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                {user.email}
              </span>
              <span
                style={{
                  padding: '3px 8px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--color-accent-lime)',
                  color: '#1A1E00',
                  fontFamily: 'var(--font-brand)',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                {user.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                style={{
                  background: 'none',
                  border: '1px solid var(--color-border-subtle)',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontFamily: 'var(--font-brand)',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                  cursor: 'pointer',
                }}
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                style={{
                  fontFamily: 'var(--font-brand)',
                  fontSize: '13px',
                  lineHeight: '18px',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                  textDecoration: 'none',
                }}
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                style={{
                  fontFamily: 'var(--font-brand)',
                  fontSize: '13px',
                  lineHeight: '18px',
                  fontWeight: 600,
                  color: 'var(--color-brand-teal)',
                  textDecoration: 'none',
                }}
              >
                Đăng ký
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};
