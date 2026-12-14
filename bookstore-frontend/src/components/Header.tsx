import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authStorage, AuthUser } from '../utils/authStorage';
import { authApi } from '../api/authApi';
import { CategoryItem, productApi } from '../api/productApi';

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlKeyword = searchParams.get('keyword') ?? '';

  const [user, setUser] = useState<AuthUser | null>(() => authStorage.getUser());
  const [loggingOut, setLoggingOut] = useState(false);
  const [searchQuery, setSearchQuery] = useState(urlKeyword);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSearchQuery(urlKeyword);
  }, [urlKeyword]);

  useEffect(() => {
    return authStorage.subscribe(() => {
      setUser(authStorage.getUser());
    });
  }, []);

  useEffect(() => {
    productApi
      .getCategories()
      .then(setCategories)
      .catch(() => {
        // Header popover degrades gracefully if categories fail to load
      });
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await authApi.logout();
      navigate('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/products?keyword=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    const categoryId = searchParams.get('categoryId');
    navigate(categoryId ? `/products?categoryId=${encodeURIComponent(categoryId)}` : '/products');
  };

  const handleSelectCategory = (categoryId?: number) => {
    setMenuOpen(false);
    if (categoryId !== undefined) {
      navigate(`/products?categoryId=${categoryId}`);
    } else {
      navigate('/products');
    }
  };

  return (
    <header style={{ position: 'sticky', top: 0, zIndex: 20, width: '100%' }}>
      {/* Top Strip (#015D47) */}
      <div
        style={{
          backgroundColor: 'var(--color-brand-teal)',
          color: '#FFFFFF',
          fontSize: '12px',
          lineHeight: '16px',
        }}
      >
        <div
          style={{
            maxWidth: '1240px',
            margin: '0 auto',
            padding: '6px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>BookStore — Nhà sách trực tuyến chính hãng</span>
          <span>Giao hàng toàn quốc</span>
        </div>
      </div>

      {/* Main White Header */}
      <div
        style={{
          backgroundColor: 'var(--color-card-bg)',
          borderBottom: '1px solid var(--color-border-subtle)',
        }}
      >
        <div
          style={{
            maxWidth: '1240px',
            margin: '0 auto',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '20px',
            flexWrap: 'wrap',
          }}
        >
          {/* Logo + Category Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Link
              to="/"
              style={{
                fontFamily: 'var(--font-brand)',
                fontSize: '24px',
                lineHeight: '28px',
                letterSpacing: '-0.4px',
                fontWeight: 700,
                color: 'var(--color-brand-teal)',
                textDecoration: 'none',
              }}
            >
              BookStore
            </Link>

            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((prev) => !prev)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'none',
                  border: '1px solid transparent',
                  borderRadius: '6px',
                  padding: '6px 8px',
                  color: menuOpen ? 'var(--color-action-orange)' : 'var(--color-text-secondary)',
                  fontFamily: 'var(--font-brand)',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
                <span>Danh mục</span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    minWidth: '220px',
                    backgroundColor: 'var(--color-card-bg)',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: '8px',
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
                    padding: '6px',
                    zIndex: 30,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelectCategory(undefined)}
                    style={{
                      textAlign: 'left',
                      background: 'none',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '8px 10px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--color-brand-teal)',
                      cursor: 'pointer',
                    }}
                  >
                    Tất cả sản phẩm
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.categoryId}
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectCategory(cat.categoryId)}
                      style={{
                        textAlign: 'left',
                        background: 'none',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '8px 10px',
                        fontSize: '13px',
                        color: 'var(--color-text-primary)',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span>{cat.name}</span>
                      <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                        {cat.productCount}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Search Bar (UI scaffold ready for UC-05) */}
          <form
            onSubmit={handleSearchSubmit}
            style={{
              flex: 1,
              minWidth: '240px',
              maxWidth: '520px',
              display: 'flex',
              alignItems: 'center',
              border: '1px solid var(--color-border-subtle)',
              borderRadius: '8px',
              padding: '3px',
              backgroundColor: 'var(--color-card-bg)',
            }}
          >
            <input
              type="text"
              placeholder="Tìm kiếm sách, văn phòng phẩm..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                padding: '6px 12px',
                fontSize: '13px',
                fontFamily: 'var(--font-body)',
                color: 'var(--color-text-primary)',
                backgroundColor: 'transparent',
              }}
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                aria-label="Xóa từ khóa"
                onClick={handleClearSearch}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '4px 8px',
                  fontSize: '16px',
                  lineHeight: 1,
                  color: 'var(--color-text-muted)',
                  cursor: 'pointer',
                }}
              >
                ×
              </button>
            )}
            <button
              type="submit"
              aria-label="Tìm kiếm"
              style={{
                backgroundColor: 'var(--color-action-orange)',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '6px',
                padding: '7px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
          </form>

          {/* Actions: Giỏ hàng & Tài khoản */}
          <nav style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <Link
              to="/cart"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                textDecoration: 'none',
                color: 'var(--color-text-secondary)',
                fontSize: '12px',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <span>Giỏ hàng</span>
            </Link>

            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                    color: 'var(--color-brand-teal)',
                    fontSize: '12px',
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  {user.role === 'CUSTOMER' ? (
                    <Link
                      to="/profile"
                      aria-label="Hồ sơ của tôi"
                      style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'inherit' }}
                    >
                      {user.fullName || user.email}
                    </Link>
                  ) : (
                    <span style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.fullName || user.email}
                    </span>
                  )}
                </div>
                <span
                  style={{
                    padding: '2px 7px',
                    borderRadius: '4px',
                    backgroundColor: 'var(--color-accent-lime)',
                    color: 'var(--color-brand-teal)',
                    fontFamily: 'var(--font-brand)',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  {user.role}
                </span>
                {user.role !== 'CUSTOMER' && (
                  <Link
                    to={user.role === 'ADMIN' ? '/admin/products' : '/staff/products'}
                    style={{ color: 'var(--color-brand-teal)', fontSize: '12px', fontWeight: 600 }}
                  >
                    Quản lý sản phẩm
                  </Link>
                )}
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogout}
                  style={{
                    background: 'none',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    fontFamily: 'var(--font-brand)',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: 'var(--color-text-primary)',
                    cursor: loggingOut ? 'not-allowed' : 'pointer',
                    opacity: loggingOut ? 0.65 : 1,
                  }}
                >
                  {loggingOut ? 'Đang xử lý...' : 'Đăng xuất'}
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '2px',
                  textDecoration: 'none',
                  color: 'var(--color-text-secondary)',
                  fontSize: '12px',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Tài khoản</span>
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};
