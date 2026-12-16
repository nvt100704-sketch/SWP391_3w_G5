import axiosClient from './axiosClient';

export interface InventoryItem {
  productId: number;
  name: string;
  status: string;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export interface Page<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
}

export interface ReceiptLine {
  productId: number;
  name: string;
  deliveredQuantity: number;
  unitCost: number | null;
  acceptedQuantity: number | null;
  rejectionReason: string | null;
}

export interface Receipt {
  id: number;
  status: string;
  creator: string;
  reviewer: string | null;
  canCancel: boolean;
  supplierName: string | null;
  invoiceNumber: string | null;
  note: string | null;
  createdAt: string;
  reviewedAt: string | null;
  expectedTotal: number | null;
  acceptedTotal: number | null;
  items: ReceiptLine[];
}

export const receiptLabels: Record<string, string> = {
  PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt toàn bộ', PARTIALLY_APPROVED: 'Đã duyệt một phần',
  REJECTED: 'Đã từ chối', CANCELLED: 'Đã hủy',
};

export const money = (value: number | null) => value == null ? '—' : value.toLocaleString('vi-VN') + ' ₫';
export const dateTime = (value: string) => new Date(value).toLocaleString('vi-VN');

export interface Movement {
  id: number;
  productId: number;
  name: string;
  movementType: string;
  createdAt: string;
  onHandChange: number;
  reservedChange: number;
  onHandAfter: number;
  reservedAfter: number;
  receiptId: number | null;
  orderId: number | null;
}

export const inventoryApi = {
  movements: async (params: URLSearchParams, signal: AbortSignal) =>
    (await axiosClient.get<Page<Movement>>('/inventory/movements', { params, signal })).data,
  list: async (keyword: string, page: number, signal: AbortSignal, filter = 'ALL') =>
    (await axiosClient.get<Page<InventoryItem>>('/inventory', { params: { keyword, page, filter }, signal })).data,
  receipts: async (keyword: string, status: string, page: number, signal: AbortSignal) =>
    (await axiosClient.get<Page<Receipt>>('/inventory/receipts', { params: { keyword, status: status || undefined, page }, signal })).data,
  detail: async (id: string, signal: AbortSignal) =>
    (await axiosClient.get<Receipt>(`/inventory/receipts/${id}`, { signal })).data,
  create: async (request: { supplierName: string; invoiceNumber: string; note: string;
      items: { productId: number; deliveredQuantity: number; unitCost: number }[] }) =>
    (await axiosClient.post<number>('/inventory/receipts', request)).data,
  review: (id: number, items: { productId: number; acceptedQuantity: number; rejectionReason: string }[]) =>
    axiosClient.patch(`/inventory/receipts/${id}/review`, { items }),
  cancel: (id: number) => axiosClient.patch(`/inventory/receipts/${id}/cancel`),
};
