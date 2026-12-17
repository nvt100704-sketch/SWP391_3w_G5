import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authStorage, AuthUser } from '../utils/authStorage';
import { CategoryItem, productApi } from '../api/productApi';

import { cartApi } from '../api/cartApi';
import { notificationApi, notificationsChangedEvent } from '../api/notificationApi';
import { CustomerMenu } from './CustomerMenu';

const UNREAD_POLL_MS = 30_000;

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlKeyword = searchParams.get('keyword') ?? '';

  const [user, setUser] = useState<AuthUser | null>(() => authStorage.getUser());
  const [searchQuery, setSearchQuery] = useState(urlKeyword);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [unread, setUnread] = useState<{ customerId: number; count: number }>();
  const customerId = user?.role === 'CUSTOMER' ? user.userId : undefined;
  const unreadCount = unread?.customerId === customerId ? unread?.count ?? 0 : 0;

  useEffect(() => {
    if (customerId === undefined) return;

    let request: AbortController | undefined;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      request?.abort();
      const controller = new AbortController();
      request = controller;
      notificationApi.unreadCount(controller.signal).then((nextCount) => {
        if (!controller.signal.aborted) setUnread({ customerId, count: nextCount });
      }).catch(() => {
        // Keep the last count if the connection briefly fails. The next refresh retries.
      });
    };
    refresh();
    const timer = window.setInterval(refresh, UNREAD_POLL_MS);
    window.addEventListener('focus', refresh);
    window.addEventListener(notificationsChangedEvent, refresh);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(notificationsChangedEvent, refresh);
    };
  }, [customerId]);

  useEffect(() => {
    setCount(0);
    if (user?.role !== 'CUSTOMER') return;
    let request = 0;
    const refresh = () => {
      const current = ++request;
      cartApi.count().then(n => { if (current === request) setCount(n); }).catch(() => {
        if (current === request) setCount(0);
      });
    };
    refresh();
    window.addEventListener('cart-changed', refresh);
    return () => {
      request++;
      window.removeEventListener('cart-changed', refresh);
    };
  }, [user?.userId, user?.role]);

  const [accountOpen, setAccountOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);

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
    if (!menuOpen && !accountOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (accountOpen && actionsRef.current && !actionsRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen, accountOpen]);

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

  const accountDestination = !user
    ? '/login'
    : user.role === 'ADMIN'
      ? '/admin/dashboard'
      : user.role === 'STAFF'
        ? '/staff/orders'
        : '/customer/profile';

  const actionItemStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    background: 'none',
    border: 'none',
    padding: '2px 4px',
    fontFamily: 'var(--font-body)',
    fontSize: '12px',
    lineHeight: '16px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    textDecoration: 'none',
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
            gap: '16px',
            flexWrap: 'nowrap',
          }}
        >
          {/* Logo + Category Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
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
                className="bs-header-action"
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
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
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

          {/* Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            style={{
              flex: 1,
              minWidth: '180px',
              maxWidth: '480px',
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
                minWidth: 0,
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

          {/* Right-Side Action Cluster: Thông báo | Mã giảm giá | Giỏ hàng | Tài khoản */}
          <nav

            aria-label="Tiện ích khách hàng"
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              gap: '18px',
              flexShrink: 0,
            }}
          >
            {user?.role === 'CUSTOMER' && <Link to="/customer/notifications" className="bs-header-action notification-link" style={actionItemStyle}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              <span>Thông báo</span>
              {unreadCount > 0 && <span className="cart-badge" aria-label={`${unreadCount} thông báo chưa đọc`}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>}
            </Link>}
            <Link to="/vouchers" className="bs-header-action" style={actionItemStyle}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                <path d="M13 5v2" />
                <path d="M13 17v2" />
                <path d="M13 11v2" />
              </svg>
              <span>Mã giảm giá</span>
            </Link>

            {user?.role !== 'ADMIN' && user?.role !== 'STAFF' && (
              <Link to="/cart" className="bs-header-action cart-link" style={actionItemStyle}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="8" cy="21" r="1" />
                  <circle cx="19" cy="21" r="1" />
                  <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
                </svg>
                <span>Giỏ hàng</span>
                {count > 0 && <span className="cart-badge" aria-label={count + ' sản phẩm'}>{count > 99 ? '99+' : count}</span>}
              </Link>
            )}

            {user?.role === 'CUSTOMER' && (
              <Link to="/customer/orders" className="bs-header-action" style={actionItemStyle}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="5" y="3" width="14" height="18" rx="2" />
                  <path d="M9 8h6M9 12h6M9 16h4" />
                </svg>
                <span>Đơn hàng</span>
              </Link>
            )}


            {user?.role === 'ADMIN' && (
              <Link to="/admin/dashboard" className="btn btn-sm btn-secondary">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect width="7" height="9" x="3" y="3" rx="1" />
                  <rect width="7" height="5" x="14" y="3" rx="1" />
                  <rect width="7" height="9" x="14" y="12" rx="1" />
                  <rect width="7" height="5" x="3" y="16" rx="1" />
                </svg>
                <span>Trang quản trị</span>
              </Link>
            )}

            {user?.role === 'STAFF' && (
              <Link to="/staff/orders" className="btn btn-sm btn-secondary">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect width="7" height="9" x="3" y="3" rx="1" />
                  <rect width="7" height="5" x="14" y="3" rx="1" />
                  <rect width="7" height="9" x="14" y="12" rx="1" />
                  <rect width="7" height="5" x="3" y="16" rx="1" />
                </svg>
                <span>Trang nhân viên</span>
              </Link>
            )}

            <div className="account-trigger" ref={actionsRef}
              onMouseEnter={() => { if (user?.role === 'CUSTOMER' && matchMedia('(hover:hover)').matches) setAccountOpen(true); }}
              onMouseLeave={() => setAccountOpen(false)}
              onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false); }}
              onKeyDown={event => { if (event.key === 'Escape') setAccountOpen(false); }}>
            <Link
              to={accountDestination}
              className="bs-header-action"
              style={{
                ...actionItemStyle,
                color: user ? 'var(--color-brand-teal)' : 'var(--color-text-secondary)',
                fontWeight: user ? 600 : 400,
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span
                style={{
                  maxWidth: '130px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user ? user.fullName || user.email : 'Tài khoản'}
              </span>
            </Link>
              {user?.role === 'CUSTOMER' && <>
                <button className="account-toggle" type="button" aria-label="Menu tài khoản"
                  aria-expanded={accountOpen} onClick={() => setAccountOpen(open => !open)}>▾</button>
                {accountOpen && <CustomerMenu close={() => setAccountOpen(false)} />}
              </>}
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
};
