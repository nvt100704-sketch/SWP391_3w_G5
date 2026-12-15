import axiosClient from './axiosClient';
import { OrderStatus, OrderDetail } from './orderApi';
export interface ManagedRow { id:number; recipientName:string; recipientPhone:string; status:OrderStatus; totalAmount:number; createdAt:string }
export interface ManagedResult { items:ManagedRow[]; page:number; totalPages:number }
export const listOrders = async (page:number, signal:AbortSignal, keyword:string, status:string) => (await axiosClient.get<ManagedResult>('/admin/orders',{params:{page,keyword,status:status||undefined},signal})).data;
export const getManagedOrder = async (id:string, signal:AbortSignal) => (await axiosClient.get<OrderDetail>(`/admin/orders/${id}`,{signal})).data;
export const updateManagedOrder = async (id:string,status:OrderStatus,reason:string) => (await axiosClient.patch<OrderDetail>(`/admin/orders/${id}/status`,{status,reason})).data;
