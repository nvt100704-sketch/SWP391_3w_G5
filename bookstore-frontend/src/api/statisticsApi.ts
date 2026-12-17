import axiosClient from './axiosClient';

export interface DailyRevenueItem {
  date: string;
  orderCount: number;
  revenue: number;
}

export interface TopProductItem {
  productId: number;
  productName: string;
  quantitySold: number;
  revenue: number;
}

export interface SalesStatisticsResponse {
  fromDate: string;
  toDate: string;
  totalRevenue: number;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  averageOrderValue: number;
  activeProducts: number;
  totalCustomers: number;
  dailyRevenues: DailyRevenueItem[];
  topProducts: TopProductItem[];
}

export const statisticsApi = {
  async getSalesStatistics(params?: { from?: string; to?: string }): Promise<SalesStatisticsResponse> {
    const response = await axiosClient.get<SalesStatisticsResponse>('/admin/statistics/sales', {
      params: {
        from: params?.from || undefined,
        to: params?.to || undefined,
      },
    });
    return response.data;
  },
};