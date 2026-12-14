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
  remove: async (itemId: number) => { await axiosClient.delete(`/cart/items/${itemId}`); },
  view: async (signal: AbortSignal) => (await axiosClient.get<CartItem[]>('/cart', { signal })).data,
};
