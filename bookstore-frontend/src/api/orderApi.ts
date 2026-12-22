import axiosClient from './axiosClient';

export type PaymentMethod = 'COD' | 'VNPAY';
export type OrderStatus = 'PENDING_PAYMENT' | 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'SHIPPING' | 'DELIVERED' | 'CANCELED' | 'PAYMENT_EXPIRED';

export interface OrderLine { productId: number; name: string; quantity: number; unitPrice: number; imageUrl: string | null }

export interface CheckoutSummary {
  items: OrderLine[];
  subtotal: number;
  voucherCode: string | null;
  voucherDiscount: number;
  shippingFee: number;
  totalAmount: number;
}

export interface OrderSummary {
  orderId: number;
  orderCode: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED';
  totalAmount: number;
  createdAt: string;
  paymentExpiresAt: string | null;
  canRetryPayment: boolean;
  cancelPending: boolean;
  canCancel: boolean;
  cancelDisabledReason: string | null;
}

export interface OrderDetail {
  order: OrderSummary;
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  subtotal: number;
  voucherCode: string | null;
  voucherDiscount: number;
  shippingFee: number;
  confirmedAt: string | null;
  deliveredAt: string | null;
  canceledAt: string | null;
  cancelReason: string | null;
  items: OrderLine[];
}

export interface CheckoutRequest {
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  expectedTotal: number;
  selectedItems: Array<Pick<OrderLine, 'productId' | 'quantity'>>;
  voucherCode?: string | null;
}

interface PlacedOrder { orderId: number; orderCode: string; paymentUrl: string | null }
interface OrderHistory { items: OrderSummary[]; page: number; totalPages: number }

export const orderApi = {
  checkout: async (signal?: AbortSignal, voucherCode?: string | null) =>
    (await axiosClient.get<CheckoutSummary>('/orders/checkout', {
      params: voucherCode ? { voucherCode } : undefined,
      signal,
    })).data,
  place: async (request: CheckoutRequest) =>
    (await axiosClient.post<PlacedOrder>('/orders', request)).data,
  history: async (page: number, signal: AbortSignal) =>
    (await axiosClient.get<OrderHistory>('/orders', { params: { page }, signal })).data,
  detail: async (id: string, signal: AbortSignal) =>
    (await axiosClient.get<OrderDetail>(`/orders/${id}`, { signal })).data,
  cancel: async (id: string, reason: string) =>
    (await axiosClient.post<OrderDetail>(`/orders/${id}/cancel`, { reason })).data,
  retry: async (id: string) =>
    (await axiosClient.post<PlacedOrder>(`/orders/${id}/payment`)).data,
};
