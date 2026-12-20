import { OrderStatus, OrderSummary, PaymentMethod } from '../api/orderApi';

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

export const orderMoney = (amount: number) => vnd.format(amount);
export const orderDate = (value: string) => date.format(new Date(value));
export const paymentName = (method: PaymentMethod) => method === 'COD' ? 'Thanh toán khi nhận hàng (COD)' : 'VNPay';

export const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Chờ xác nhận',
  PENDING_CONFIRMATION: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELED: 'Đã hủy',
  PAYMENT_EXPIRED: 'Đã hủy',
};

export const orderStatusFilters = ['PENDING_CONFIRMATION', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELED'] as const;
export const visibleOrderStatus = (status: OrderStatus): OrderStatus =>
  status === 'PENDING_PAYMENT' ? 'PENDING_CONFIRMATION' : status === 'PAYMENT_EXPIRED' ? 'CANCELED' : status;
export const orderStatusLabel = (order: OrderSummary) => orderStatusLabels[visibleOrderStatus(order.status)];

export const paymentLabels: Record<OrderSummary["paymentStatus"], string> = { PENDING: "Chưa thanh toán", PAID: "Đã thanh toán", FAILED: "Thanh toán chưa thành công", EXPIRED: "Hết hạn" };
