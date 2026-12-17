import axiosClient from './axiosClient';
import { OrderDetail, OrderStatus, OrderSummary } from './orderApi';

export type OrderManagementRole = 'staff' | 'admin';

export interface ManagedOrderRow {
  order: OrderSummary;
  customerId: number;
  customerCode: string;
  customerName: string;
  recipientName: string;
  recipientPhone: string;
  allowedStatuses: OrderStatus[];
}

export interface ManagedOrderPage {
  items: ManagedOrderRow[];
  page: number;
  totalPages: number;
  totalElements: number;
}

export interface ManagedOrderDetail {
  detail: OrderDetail;
  customerId: number;
  customerCode: string;
  customerName: string;
  customerEmail: string;
  staffId: number | null;
  staffEmail: string | null;
  voucherDiscount: number;
  placedAt: string | null;
  allowedStatuses: OrderStatus[];
}

export const orderManagementApi = {
  list: async (role: OrderManagementRole, params: { page: number; keyword?: string; status?: string }, signal: AbortSignal) =>
    (await axiosClient.get<ManagedOrderPage>(`/${role}/orders`, { params, signal })).data,
  detail: async (role: OrderManagementRole, id: string, signal: AbortSignal) =>
    (await axiosClient.get<ManagedOrderDetail>(`/${role}/orders/${id}`, { signal })).data,
  updateStatus: async (role: OrderManagementRole, id: string, expectedStatus: OrderStatus, status: OrderStatus, cancelReason: string) =>
    (await axiosClient.patch<ManagedOrderDetail>(`/${role}/orders/${id}/status`, {
      expectedStatus, status, cancelReason: cancelReason || null,
    })).data,
};
