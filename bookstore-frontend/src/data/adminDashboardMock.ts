export type RevenuePeriod = 'day' | 'month' | 'quarter';

export interface RevenueBarPoint {
  label: string;
  amountMillion: number;
  amountVnd: number;
  orderCount: number;
}

export interface TopSellingProduct {
  rank: number;
  productId: number;
  name: string;
  soldQuantity: number;
  revenueVnd: number;
  coverColor: string;
}

export type OrderStatusLabel = 'Chờ xác nhận' | 'Đang giao' | 'Hoàn thành';

export interface RecentOrderItem {
  orderCode: string;
  customerName: string;
  orderDate: string;
  totalVnd: number;
  status: OrderStatusLabel;
}

export interface AdminDashboardData {
  kpis: {
    revenueFormatted: string;
    revenueGrowth: string;
    totalOrders: number;
    pendingOrdersNote: string;
    activeProducts: number;
    lowStockNote: string;
    totalCustomers: number;
    newCustomersNote: string;
  };
  revenueByPeriod: Record<RevenuePeriod, RevenueBarPoint[]>;
  topProducts: TopSellingProduct[];
  recentOrders: RecentOrderItem[];
}

export const ADMIN_DASHBOARD_MOCK: AdminDashboardData = {
  kpis: {
    revenueFormatted: '48.650.000 ₫',
    revenueGrowth: '+12,4%',
    totalOrders: 142,
    pendingOrdersNote: '18 đơn chờ xác nhận',
    activeProducts: 320,
    lowStockNote: '5 sản phẩm sắp hết hàng',
    totalCustomers: 1280,
    newCustomersNote: '+24 tài khoản mới',
  },
  revenueByPeriod: {
    day: [
      { label: '08/12', amountMillion: 5.2, amountVnd: 5200000, orderCount: 15 },
      { label: '09/12', amountMillion: 6.4, amountVnd: 6400000, orderCount: 19 },
      { label: '10/12', amountMillion: 4.8, amountVnd: 4800000, orderCount: 14 },
      { label: '11/12', amountMillion: 7.9, amountVnd: 7900000, orderCount: 23 },
      { label: '12/12', amountMillion: 8.6, amountVnd: 8600000, orderCount: 25 },
      { label: '13/12', amountMillion: 7.1, amountVnd: 7100000, orderCount: 21 },
      { label: '14/12', amountMillion: 8.65, amountVnd: 8650000, orderCount: 25 },
    ],
    month: [
      { label: 'Thg 1', amountMillion: 32.0, amountVnd: 32000000, orderCount: 94 },
      { label: 'Thg 2', amountMillion: 28.5, amountVnd: 28500000, orderCount: 82 },
      { label: 'Thg 3', amountMillion: 36.2, amountVnd: 36200000, orderCount: 106 },
      { label: 'Thg 4', amountMillion: 34.8, amountVnd: 34800000, orderCount: 101 },
      { label: 'Thg 5', amountMillion: 41.0, amountVnd: 41000000, orderCount: 118 },
      { label: 'Thg 6', amountMillion: 39.4, amountVnd: 39400000, orderCount: 112 },
      { label: 'Thg 7', amountMillion: 43.2, amountVnd: 43200000, orderCount: 124 },
      { label: 'Thg 8', amountMillion: 45.6, amountVnd: 45600000, orderCount: 132 },
      { label: 'Thg 9', amountMillion: 42.1, amountVnd: 42100000, orderCount: 120 },
      { label: 'Thg 10', amountMillion: 46.8, amountVnd: 46800000, orderCount: 136 },
      { label: 'Thg 11', amountMillion: 44.2, amountVnd: 44200000, orderCount: 129 },
      { label: 'Thg 12', amountMillion: 48.65, amountVnd: 48650000, orderCount: 142 },
    ],
    quarter: [
      { label: 'Quý 1 (T1–T3)', amountMillion: 96.7, amountVnd: 96700000, orderCount: 282 },
      { label: 'Quý 2 (T4–T6)', amountMillion: 115.2, amountVnd: 115200000, orderCount: 331 },
      { label: 'Quý 3 (T7–T9)', amountMillion: 130.9, amountVnd: 130900000, orderCount: 376 },
      { label: 'Quý 4 (T10–T12)', amountMillion: 139.65, amountVnd: 139650000, orderCount: 407 },
    ],
  },
  topProducts: [
    { rank: 1, productId: 1, name: 'Nhà Giả Kim (Tái Bản)', soldQuantity: 64, revenueVnd: 5056000, coverColor: '#015D47' },
    { rank: 2, productId: 2, name: 'Đắc Nhân Tâm', soldQuantity: 58, revenueVnd: 4988000, coverColor: '#FD550A' },
    { rank: 3, productId: 10, name: 'Atomic Habits — Thay Đổi Tí Hon', soldQuantity: 42, revenueVnd: 7056000, coverColor: '#0F766E' },
    { rank: 4, productId: 4, name: 'Cây Cam Ngọt Của Tôi', soldQuantity: 39, revenueVnd: 4212000, coverColor: '#B45309' },
    { rank: 5, productId: 9, name: 'Tư Duy Nhanh Và Chậm', soldQuantity: 27, revenueVnd: 5265000, coverColor: '#4338CA' },
  ],
  recentOrders: [
    { orderCode: 'DH-20261214-0142', customerName: 'Nguyễn Minh Anh', orderDate: '14/12/2026', totalVnd: 425000, status: 'Chờ xác nhận' },
    { orderCode: 'DH-20261214-0141', customerName: 'Trần Hoàng Nam', orderDate: '14/12/2026', totalVnd: 268000, status: 'Đang giao' },
    { orderCode: 'DH-20261213-0140', customerName: 'Lê Thị Thu Hà', orderDate: '13/12/2026', totalVnd: 615000, status: 'Hoàn thành' },
    { orderCode: 'DH-20261213-0139', customerName: 'Phạm Quốc Bảo', orderDate: '13/12/2026', totalVnd: 184000, status: 'Chờ xác nhận' },
    { orderCode: 'DH-20261212-0138', customerName: 'Võ Ngọc Linh', orderDate: '12/12/2026', totalVnd: 350000, status: 'Hoàn thành' },
  ],
};
