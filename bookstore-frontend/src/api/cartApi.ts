import axiosClient from './axiosClient';

export interface CartItem {
  cartItemId: number;
  productId: number;
  name: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  availableStock: number;
  status: string;
  deleted: boolean;
}

export const cartApi = {
  view: async (signal: AbortSignal) => (await axiosClient.get<CartItem[]>('/cart', { signal })).data,
};
