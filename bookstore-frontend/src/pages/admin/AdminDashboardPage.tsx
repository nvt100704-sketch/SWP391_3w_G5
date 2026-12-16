import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { ManagedOrderPage, orderManagementApi, OrderManagementRole } from '../../api/orderManagementApi';
import { productManagementError } from '../../api/productManagementApi';
import { authStorage } from '../../utils/authStorage';
import { orderDate, orderMoney, orderStatusLabel, visibleOrderStatus } from '../orderFormatting';
import {
  ADMIN_DASHBOARD_MOCK,
  RevenueBarPoint,
  RevenuePeriod,
} from '../../data/adminDashboardMock';

const formatVnd = (amount: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;

const cardStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  borderRadius: '8px',
  padding: '20px',
  border: '1px solid #E5E7EB',
};

export const AdminDashboardPage: React.FC = () => {
  const [period, setPeriod] = useState<RevenuePeriod>('day');
  const [hoveredPoint, setHoveredPoint] = useState<RevenueBarPoint | null>(null);

  const { kpis, revenueByPeriod, topProducts } = ADMIN_DASHBOARD_MOCK;
  const role: OrderManagementRole = authStorage.getUser()?.role === 'STAFF' ? 'staff' : 'admin';
  const [orderPage, setOrderPage] = useState<ManagedOrderPage>();
  const [orderLoading, setOrderLoading] = useState(true);
  const [orderError, setOrderError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    setOrderLoading(true);
    setOrderError('');
    setOrderPage(undefined);
    orderManagementApi.list(role, { page: 0 }, request.signal).then(result => {
      if (!request.signal.aborted) setOrderPage(result);
    }).catch(error => {
      if (!request.signal.aborted) setOrderError(productManagementError(error, 'Không thể tải đơn hàng gần đây.'));
    }).finally(() => {
      if (!request.signal.aborted) setOrderLoading(false);
    });
    return () => request.abort();
  }, [role]);
  const chartData = revenueByPeriod[period];
  const maxVal = Math.max(...chartData.map((d) => d.amountMillion), 1);

  return (
    <AdminLayout title="Tổng quan hệ thống">
      <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-secondary)' }}>
        Tổng đơn hàng và đơn hàng gần đây dùng dữ liệu thực. Doanh thu, sản phẩm và khách hàng là dữ liệu mẫu.
      </p>
      {/* Row 1: 4 KPI Summary Cards */}
      <section className="bs-kpi-grid" aria-label="Chỉ số tổng quan">
        <div style={cardStyle}>
          <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
            Doanh thu
          </div>
          <div
            style={{
              fontFamily: 'var(--font-brand)',
              fontSize: '24px',
              fontWeight: 700,
              color: '#FD550A',
              marginBottom: '10px',
            }}
          >
            {kpis.revenueFormatted}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
            <span
              style={{
                padding: '2px 8px',
                borderRadius: '999px',
                backgroundColor: '#E0F354',
                color: '#015D47',
                fontWeight: 700,
              }}
            >
              {kpis.revenueGrowth}
            </span>
            <span style={{ color: 'var(--color-text-secondary)' }}>so với kỳ trước</span>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
            Tổng đơn hàng
          </div>
          <div
            style={{
              fontFamily: 'var(--font-brand)',
              fontSize: '24px',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              marginBottom: '10px',
            }}
          >
            {orderLoading ? '…' : orderPage?.totalElements ?? '—'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
            Tất cả trạng thái
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
            Sản phẩm đang bán
          </div>
          <div
            style={{
              fontFamily: 'var(--font-brand)',
              fontSize: '24px',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              marginBottom: '10px',
            }}
          >
            {kpis.activeProducts}
          </div>
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#FD550A' }}>
            {kpis.lowStockNote}
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
            Khách hàng
          </div>
          <div
            style={{
              fontFamily: 'var(--font-brand)',
              fontSize: '24px',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              marginBottom: '10px',
            }}
          >
            {new Intl.NumberFormat('vi-VN').format(kpis.totalCustomers)}
          </div>
          <div style={{ fontSize: '12px', color: '#015D47', fontWeight: 600 }}>
            {kpis.newCustomersNote}
          </div>
        </div>
      </section>

      {/* Row 2: 2-Column Split (65% Left / 35% Right) */}
      <section className="bs-dashboard-split">
        {/* Left Card: Phân bố doanh thu */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-brand)',
                  fontSize: '16px',
                  fontWeight: 700,
                  color: '#015D47',
                }}
              >
                Phân bố doanh thu
              </h2>
              <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                Đơn vị: Triệu VNĐ
              </span>
            </div>

            <div
              role="group"
              aria-label="Chu kỳ thống kê doanh thu"
              style={{
                display: 'inline-flex',
                padding: '3px',
                borderRadius: '6px',
                backgroundColor: '#F3F4F6',
                gap: '2px',
              }}
            >
              {(
                [
                  { id: 'day', label: 'Theo ngày' },
                  { id: 'month', label: 'Theo tháng' },
                  { id: 'quarter', label: 'Theo quý (3 tháng)' },
                ] as const
              ).map((tab) => {
                const active = period === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setPeriod(tab.id);
                      setHoveredPoint(null);
                    }}
                    style={{
                      border: 'none',
                      borderRadius: '4px',
                      padding: '6px 10px',
                      fontFamily: 'var(--font-brand)',
                      fontSize: '12px',
                      fontWeight: 600,
                      backgroundColor: active ? '#FFFFFF' : 'transparent',
                      color: active ? '#FD550A' : 'var(--color-text-secondary)',
                      boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Vertical Bar Chart */}
          <div style={{ position: 'relative', paddingTop: '28px', flex: 1, minHeight: '240px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            {hoveredPoint && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  padding: '6px 12px',
                  borderRadius: '6px',
                  backgroundColor: '#151C27',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  display: 'flex',
                  gap: '10px',
                  alignItems: 'center',
                }}
              >
                <strong>{hoveredPoint.label}</strong>
                <span>{formatVnd(hoveredPoint.amountVnd)}</span>
                <span style={{ color: '#E0F354' }}>{hoveredPoint.orderCount} đơn</span>
              </div>
            )}

            <div
              style={{
                position: 'relative',
                height: '200px',
                display: 'grid',
                gridTemplateColumns: `repeat(${chartData.length}, minmax(0, 1fr))`,
                gap: chartData.length > 8 ? '8px' : '16px',
                alignItems: 'end',
                borderBottom: '1px solid #E5E7EB',
                paddingBottom: '4px',
                backgroundImage:
                  'repeating-linear-gradient(to top, transparent, transparent 49px, #E5E7EB 49px, #E5E7EB 50px)',
              }}
            >
              {chartData.map((point) => {
                const heightPct = Math.max(8, Math.round((point.amountMillion / maxVal) * 100));
                const isHovered = hoveredPoint?.label === point.label;
                return (
                  <div
                    key={point.label}
                    onMouseEnter={() => setHoveredPoint(point)}
                    onMouseLeave={() => setHoveredPoint(null)}
                    style={{
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                      {point.amountMillion}
                    </span>
                    <div
                      style={{
                        width: '100%',
                        maxWidth: '42px',
                        height: `${heightPct}%`,
                        backgroundColor: isHovered ? '#D64400' : '#FD550A',
                        borderRadius: '4px 4px 0 0',
                        transition: 'height 200ms ease, background-color 120ms ease',
                      }}
                    />
                  </div>
                );
              })}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${chartData.length}, minmax(0, 1fr))`,
                gap: chartData.length > 8 ? '8px' : '16px',
                paddingTop: '8px',
                textAlign: 'center',
              }}
            >
              {chartData.map((point) => (
                <span
                  key={point.label}
                  style={{
                    fontSize: '11px',
                    color: 'var(--color-text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {point.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Card: Sản phẩm bán chạy */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-brand)',
              fontSize: '16px',
              fontWeight: 700,
              color: '#015D47',
            }}
          >
            Sản phẩm bán chạy
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {topProducts.map((item) => (
              <div
                key={item.productId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  paddingBottom: '10px',
                  borderBottom: '1px solid #F3F4F6',
                }}
              >
                <span
                  style={{
                    width: '24px',
                    fontFamily: 'var(--font-brand)',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: item.rank === 1 ? '#FD550A' : '#015D47',
                  }}
                >
                  #{item.rank}
                </span>

                <div
                  style={{
                    width: '36px',
                    height: '46px',
                    borderRadius: '4px',
                    backgroundColor: item.coverColor,
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FFFFFF',
                    fontSize: '10px',
                    fontWeight: 700,
                  }}
                >
                  BS
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--color-text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.name}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    {item.soldQuantity} đã bán
                  </div>
                </div>

                <div
                  style={{
                    fontFamily: 'var(--font-brand)',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#FD550A',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatVnd(item.revenueVnd)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Row 3: Đơn hàng gần đây */}
      <section style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-brand)',
              fontSize: '16px',
              fontWeight: 700,
              color: '#015D47',
            }}
          >
            Đơn hàng gần đây
          </h2>
          <Link
            to={`/${role}/orders`}
            style={{
              fontFamily: 'var(--font-brand)',
              fontSize: '13px',
              fontWeight: 600,
              color: '#FD550A',
              textDecoration: 'none',
            }}
          >
            Xem tất cả →
          </Link>
        </div>

        {orderError && <Alert type="error" message={orderError} />}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #E5E7EB', textAlign: 'left', color: 'var(--color-text-secondary)' }}>
                <th style={{ padding: '10px 8px' }}>Mã đơn</th>
                <th style={{ padding: '10px 8px' }}>Khách hàng</th>
                <th style={{ padding: '10px 8px' }}>Ngày đặt</th>
                <th style={{ padding: '10px 8px' }}>Tổng tiền</th>
                <th style={{ padding: '10px 8px' }}>Trạng thái</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {orderLoading && <tr><td colSpan={6} style={{ padding: 12 }}>Đang tải đơn hàng...</td></tr>}
              {!orderLoading && !orderError && !orderPage?.items.length && <tr><td colSpan={6} style={{ padding: 12 }}>Chưa có đơn hàng.</td></tr>}
              {orderPage?.items.slice(0, 5).map(({ order, customerName }) => (
                <tr key={order.orderId} style={{ borderBottom: '1px solid #F3F4F6' }}>
                  <td style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                    {order.orderCode}
                  </td>
                  <td style={{ padding: '12px 8px' }}>{customerName}</td>
                  <td style={{ padding: '12px 8px', color: 'var(--color-text-secondary)' }}>
                    {orderDate(order.createdAt)}
                  </td>
                  <td style={{ padding: '12px 8px', fontWeight: 700, color: '#FD550A' }}>
                    {orderMoney(order.totalAmount)}
                  </td>
                  <td style={{ padding: '12px 8px' }}>
                    <span className="bs-management-status" data-status={visibleOrderStatus(order.status)}>{orderStatusLabel(order)}</span>
                  </td>
                  <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                    <Link
                      to={`/${role}/orders/${order.orderId}`}
                      style={{
                        color: '#015D47',
                        fontWeight: 600,
                        textDecoration: 'none',
                      }}
                    >
                      Chi tiết
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
};
