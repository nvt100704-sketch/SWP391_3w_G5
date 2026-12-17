import axios from 'axios';
import axiosClient, { ApiErrorResponse } from './axiosClient';
import { OrderStatus, PaymentMethod } from './orderApi';

export type CustomerRole = 'admin' | 'staff';
export type EditableStatus = 'ACTIVE' | 'LOCKED';
export type CustomerStatus = EditableStatus;
export interface CustomerSummary {
  customerId: number; customerCode: string; fullName: string; email: string | null; phone: string | null; status: string;
}
export interface CustomerOrderSummary {
  orderId: number; orderCode: string; status: OrderStatus; paymentMethod: PaymentMethod;
  totalAmount: number; createdAt: string;
}
export interface CustomerPage<T> {
  items: T[]; page: number; size: number; totalElements: number; totalPages: number;
}
export interface CustomerStatusChange {
  changeId: number; previousStatus: EditableStatus; status: EditableStatus;
  reason: string; adminId: number; changedAt: string;
}
export interface CustomerDetail extends CustomerSummary {
  hasAddress: boolean; createdAt: string; orders: CustomerPage<CustomerOrderSummary>;
  statusHistory: CustomerStatusChange[];
}
export const accountLabels: Record<CustomerStatus, string> = {
  ACTIVE: 'Hoạt động', LOCKED: 'Đã khóa',
};
export const accountStatusLabel = (status: string) => accountLabels[status as CustomerStatus] ?? status;
export const filterStatuses = Object.keys(accountLabels) as CustomerStatus[];
export const editableStatuses: EditableStatus[] = ['ACTIVE', 'LOCKED'];
export const customerApi = {
  list: async (role: CustomerRole, params: { page: number; keyword?: string; status?: string }, signal?: AbortSignal) =>
    (await axiosClient.get<CustomerPage<CustomerSummary>>(`/${role}/customers`, { params, signal })).data,
  detail: async (role: CustomerRole, id: string, orderPage: number, signal?: AbortSignal) =>
    (await axiosClient.get<CustomerDetail>(`/${role}/customers/${encodeURIComponent(id)}`, { params: { orderPage }, signal })).data,
  update: async (id: string, orderPage: number, expectedStatus: string, status: EditableStatus, reason: string) =>
    (await axiosClient.patch<CustomerDetail>(`/admin/customers/${encodeURIComponent(id)}/status`, {
      expectedStatus, status, reason
    }, { params: { orderPage } })).data,
};
export const customerError = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    if (error.response?.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (error.response?.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
    return error.response?.data?.message || fallback;
  }
  return fallback;
};
