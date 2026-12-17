import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { ManagedOrderPage, orderManagementApi, OrderManagementRole } from '../../api/orderManagementApi';
import { productManagementError } from '../../api/productManagementApi';
import { SalesStatisticsResponse, statisticsApi } from '../../api/statisticsApi';
import { authStorage } from '../../utils/authStorage';
import { orderDate, orderMoney, orderStatusLabel } from '../orderFormatting';

type ChartPeriod = 'day' | 'month' | 'quarter';

interface ChartBarPoint {
  label: string;
  amountVnd: number;
  amountMillion: number;
  orderCount: number;
}

const COVER_COLORS = ['#015D47', '#FD550A', '#1E3A8A', '#7C3AED', '#0F766E'];

const formatVnd = (amount: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))} ₫`;

const toDateInput = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const formatDayLabel = (isoDate: string): string => {
  const [, month, day] = isoDate.split('-');
  return day && month ? `${day}/${month}` : isoDate;
};

const buildChartData = (
  dailyRevenues: SalesStatisticsResponse['dailyRevenues'],
  period: ChartPeriod
): ChartBarPoint[] => {
  if (period === 'day') {
    return dailyRevenues.map((item) => ({
      label: formatDayLabel(item.date),
      amountVnd: item.revenue,
      amountMillion: Number((item.revenue / 1_000_000).toFixed(2)),
      orderCount: item.orderCount,
    }));
  }

  const grouped = new Map<string, { amountVnd: number; orderCount: number }>();
  dailyRevenues.forEach((item) => {
    const [year, monthStr] = item.date.split('-');
    const month = Number(monthStr);
    const key =
      period === 'month'
        ? `T${month}/${year.slice(2)}`
        : `Q${Math.ceil(month / 3)}/${year}`;
    const prev = grouped.get(key) ?? { amountVnd: 0, orderCount: 0 };
    grouped.set(key, {
      amountVnd: prev.amountVnd + item.revenue,
      orderCount: prev.orderCount + item.orderCount,
    });
  });

  return Array.from(grouped.entries()).map(([label, val]) => ({
    label,
    amountVnd: val.amountVnd,
    amountMillion: Number((val.amountVnd / 1_000_000).toFixed(2)),
    orderCount: val.orderCount,
  }));
};

const cardStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  borderRadius: '8px',
  padding: '20px',
  border: '1px solid #E5E7EB',
};

export const AdminDashboardPage: React.FC = () => {
  const [period, setPeriod] = useState<ChartPeriod>('day');
  const [hoveredPoint, setHoveredPoint] = useState<ChartBarPoint | null>(null);

  const role: OrderManagementRole = authStorage.getUser()?.role === 'STAFF' ? 'staff' : 'admin';

  // Real Orders state
  const [orderPage, setOrderPage] = useState<ManagedOrderPage>();
  const [orderLoading, setOrderLoading] = useState(true);
  const [orderError, setOrderError] = useState('');

  // UC-29: Real Sales Statistics state
  const [stats, setStats] = useState<SalesStatisticsResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    setOrderLoading(true);
    setOrderError('');
    setOrderPage(undefined);
    orderManagementApi.list(role, { page: 0 }, request.signal).then((result) => {
      if (!request.signal.aborted) setOrderPage(result);
    }).catch((error) => {
      if (!request.signal.aborted) {
        setOrderError(productManagementError(error, 'Không thể tải đơn hàng gần đây.'));
      }
    }).finally(() => {
      if (!request.signal.aborted) setOrderLoading(false);
    });
    return () => request.abort();
  }, [role]);

  useEffect(() => {
    let active = true;
    const end = new Date();
    const daysBack = period === 'day' ? 29 : period === 'month' ? 179 : 364;
    const start = new Date(end.getTime() - daysBack * 24 * 60 * 60 * 1000);

    setStatsLoading(true);
    setStatsError('');
    statisticsApi
      .getSalesStatistics({ from: toDateInput(start), to: toDateInput(end) })
      .then((res) => {
        if (active) setStats(res);
      })
      .catch((error) => {
        if (active) {
          setStatsError(productManagementError(error, 'Không thể tải thống kê doanh thu.'));
        }
      })
      .finally(() => {
        if (active) setStatsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [period]);

  const chartData = stats ? buildChartData(stats.dailyRevenues, period) : [];
  const maxVal = Math.max(...chartData.map((d) => d.amountMillion), 0.1);
  const topProducts = stats?.topProducts ?? [];

  return (
    <AdminLayout title="Tổng quan hệ thống">
      <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-secondary)' }}>
        Toàn bộ chỉ số, biểu đồ doanh thu, sản phẩm bán chạy và đơn hàng đều dùng dữ liệu thực.
      </p>

      {statsError && <Alert type="error" message={statsError} />}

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
            {statsLoading ? '…' : stats ? formatVnd(stats.totalRevenue) : '0 ₫'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
            {stats ? `${stats.completedOrders} đơn đã giao` : 'Đơn hàng DELIVERED'}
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
            {statsLoading ? '…' : stats ? new Intl.NumberFormat('vi-VN').format(stats.activeProducts) : '—'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
            Trạng thái ACTIVE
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
            {statsLoading ? '…' : stats ? new Intl.NumberFormat('vi-VN').format(stats.totalCustomers) : '—'}
          </div>
          <div style={{ fontSize: '12px', color: '#015D47', fontWeight: 600 }}>
            Tài khoản hiện có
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

            {statsLoading ? (
              <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                Đang tải biểu đồ doanh thu...
              </div>
            ) : chartData.length === 0 ? (
              <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                Chưa có doanh thu từ đơn hàng đã giao (DELIVERED) trong kỳ này.
              </div>
            ) : (
              <>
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
              </>
            )}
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
            {statsLoading && (
              <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>Đang tải...</div>
            )}
            {!statsLoading && topProducts.length === 0 && (
              <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                Chưa có sản phẩm bán chạy trong kỳ này.
              </div>
            )}
            {topProducts.map((item, idx) => (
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
                    color: idx === 0 ? '#FD550A' : '#015D47',
                  }}
                >
                  #{idx + 1}
                </span>

                <div
                  style={{
                    width: '36px',
                    height: '46px',
                    borderRadius: '4px',
                    backgroundColor: COVER_COLORS[idx % COVER_COLORS.length],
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
                    {item.productName}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    {item.quantitySold} đã bán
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
                  {formatVnd(item.revenue)}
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
                    <span className="bs-management-status" data-status={order.status}>{orderStatusLabel(order)}</span>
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