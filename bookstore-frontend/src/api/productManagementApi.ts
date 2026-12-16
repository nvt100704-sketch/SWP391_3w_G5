import axios from 'axios';
import axiosClient, { ApiErrorResponse } from './axiosClient';
import { PagedProductResponse, ProductDetail } from './productApi';

export interface ProductCategoryOption {
  categoryId: number;
  name: string;
}

export const productStatuses = [
  { value: 'ACTIVE', label: 'Đang bán' },
  { value: 'OUT_OF_STOCK', label: 'Hết hàng' },
  { value: 'INACTIVE', label: 'Ngừng bán' },
];

export const productStatusLabel = (status: string) =>
  productStatuses.find((option) => option.value === status)?.label ?? status;

export const productTypeLabel = (type: string) => {
  if (type === 'BOOK') return 'Sách';
  if (type === 'STATIONERY') return 'Văn phòng phẩm';
  return type;
};

export interface SaveProductRequest {
  name: string;
  productType: string;
  categoryId: number;
  sellingPrice: number;
  description: string;
  imageUrl: string;
  authorName: string;
  publisherName: string;
  brandName: string;
}

export const productManagementError = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) return fallback;

  const validationMessage = Object.values(error.response?.data?.errors ?? {})[0];
  if (validationMessage) return validationMessage;
  if (error.response?.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (error.response?.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
  return error.response?.data?.message || fallback;
};

export const productManagementApi = {
  list: async (
    role: 'admin' | 'staff',
    params: { keyword: string; status: string; categoryId?: number; page: number },
    signal: AbortSignal,
  ) =>
    (await axiosClient.get<PagedProductResponse>(`/${role}/products`, { params, signal })).data,

  listCategories: async (role: 'admin' | 'staff', signal: AbortSignal) =>
    (await axiosClient.get<ProductCategoryOption[]>(`/${role}/products/categories`, { signal })).data,

  detail: async (id: string, signal: AbortSignal) =>
    (await axiosClient.get<ProductDetail>(`/staff/products/${id}`, { signal })).data,

  update: async (id: number, request: SaveProductRequest) =>
    (await axiosClient.put<ProductDetail>(`/staff/products/${id}`, request)).data,

  changeStatus: async (id: number, status: string) =>
    (await axiosClient.patch<ProductDetail>(`/staff/products/${id}/status`, { status })).data,

  create: async (request: SaveProductRequest) =>
    (await axiosClient.post<ProductDetail>('/admin/products', request)).data,

  remove: async (id: number) => {
    await axiosClient.delete(`/admin/products/${id}`);
  },
};
