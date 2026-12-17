import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/authApi';
import { authStorage } from '../utils/authStorage';

interface AdminLayoutProps {
  title: string;
  children: React.ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  adminOnly?: boolean;
  staffOnly?: boolean;
  icon: React.ReactNode;
}

const buildNavItems = (basePath: '/admin' | '/staff'): NavItem[] => [
  {
    to: `${basePath}/dashboard`,
    label: 'Tổng quan',
    adminOnly: true,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="9" rx="1" />
        <rect x="14" y="3" width="7" height="5" rx="1" />
        <rect x="14" y="12" width="7" height="9" rx="1" />
        <rect x="3" y="16" width="7" height="5" rx="1" />
      </svg>
    ),
  },
  {
    to: `${basePath}/orders`,
    label: 'Đơn hàng',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
  },
  {
    to: `${basePath}/products`,
    label: 'Sản phẩm',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      </svg>
    ),
  },
  {
    to: `${basePath}/categories`,
    label: 'Danh mục',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" />
        <path d="M7 7h.01" />
      </svg>
    ),
  },
  {
    to: `${basePath}/inventory`,
    label: 'Tồn kho',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7.5 4.27 9 5.15" />
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
      </svg>
    ),
  },
  {
    to: `${basePath}/inventory/receipts`,
    label: basePath === '/staff' ? 'Danh sách phiếu nhập' : 'Danh sách tất cả phiếu nhập',
    icon: <span aria-hidden="true">▤</span>,
  },
  {
    to: `${basePath}/inventory/history`,
    label: 'Lịch sử kho',
    icon: <span aria-hidden="true">↕</span>,
  },
  {
    to: `${basePath}/vouchers`,
    label: 'Mã giảm giá',
    adminOnly: true,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
        <path d="M13 5v2" />
        <path d="M13 17v2" />
        <path d="M13 11v2" />
      </svg>
    ),
  },
  {
    to: `${basePath}/customers`,
    label: 'Khách hàng',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="7" r="4" /><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>
      </svg>
    ),
  },
  {
    to: `${basePath}/users`,
    label: 'Tài khoản',
    adminOnly: true,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    to: `${basePath}/notifications`,
    label: 'Thông báo khách hàng',
    staffOnly: true,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21a2 2 0 0 0 4 0" />
      </svg>
    ),
  },
  {
    to: `${basePath}/reviews`,
    label: 'Đánh giá',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({ title, children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const user = authStorage.getUser();
  const [loggingOut, setLoggingOut] = useState(false);

  const isStaff = user?.role === 'STAFF';
  const basePath: '/admin' | '/staff' = isStaff ? '/staff' : '/admin';
  const homePath = isStaff ? '/staff/orders' : '/admin/dashboard';
  const navItems = buildNavItems(basePath).filter((item) => isStaff ? !item.adminOnly : !item.staffOnly);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await authApi.logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="bs-admin-shell">
      {/* Fixed Left Sidebar (#015D47, 240px) */}
      <aside className="bs-admin-sidebar">
        <div
          style={{
            padding: '20px 18px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <Link
            to={homePath}
            style={{
              fontFamily: 'var(--font-brand)',
              fontSize: '20px',
              fontWeight: 700,
              letterSpacing: '-0.3px',
              textDecoration: 'none',
            }}
          >
            <span style={{ color: '#FFFFFF' }}>Book</span>
            <span style={{ color: '#FD550A' }}>Store</span>
          </Link>
          <span
            style={{
              padding: '3px 8px',
              borderRadius: '999px',
              backgroundColor: '#E0F354',
              color: '#015D47',
              fontFamily: 'var(--font-brand)',
              fontSize: '11px',
              fontWeight: 700,
            }}
          >
            {isStaff ? 'Nhân viên' : 'Quản trị'}
          </span>
        </div>

        <nav
          aria-label={isStaff ? 'Điều hướng nhân viên' : 'Điều hướng quản trị'}
          style={{
            flex: 1,
            padding: '12px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            overflowY: 'auto',
          }}
        >
          {navItems.map((item) => {
            const isActive =
              location.pathname === item.to || (!item.to.endsWith('/inventory') && location.pathname.startsWith(`${item.to}/`));
            return (
              <Link
                key={item.to}
                to={item.to}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  borderLeft: isActive ? '3px solid #FD550A' : '3px solid transparent',
                  backgroundColor: isActive ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
                  color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.82)',
                  fontFamily: 'var(--font-brand)',
                  fontSize: '13px',
                  fontWeight: isActive ? 600 : 500,
                  textDecoration: 'none',
                  transition: 'background-color 120ms ease',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div
          style={{
            padding: '14px 12px',
            borderTop: '1px solid rgba(255, 255, 255, 0.12)',
          }}
        >
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="btn btn-md"
            style={{
              width: '100%',
              justifyContent: 'flex-start',
              gap: '10px',
              padding: '0 12px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              color: '#FFFFFF',
              borderColor: 'transparent',
              fontSize: '13px',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>{loggingOut ? 'Đang xử lý...' : 'Đăng xuất'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Top Header Bar (64px) */}
        <header
          style={{
            height: '64px',
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid #E5E7EB',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--font-brand)',
              fontSize: '18px',
              fontWeight: 700,
              color: '#015D47',
            }}
          >
            {title}
          </h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
              {user?.fullName || user?.email}
            </span>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                backgroundColor: '#E0F354',
                color: '#015D47',
                fontFamily: 'var(--font-brand)',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              {isStaff ? 'Nhân viên' : 'Quản trị viên'}
            </span>
          </div>
        </header>

        <main style={{ flex: 1, padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {children}
        </main>
      </div>
    </div>
  );
};
