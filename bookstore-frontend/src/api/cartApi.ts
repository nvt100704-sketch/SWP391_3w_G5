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
  selected: boolean;
}

interface CartResponse { items: CartItem[]; notices: string[] }

export const cartApi = {
  updateQuantity: async (itemId: number, quantity: number) => { await axiosClient.patch(`/cart/items/${itemId}/quantity`, { quantity }); },
  select: async (itemId: number, selected: boolean) => { await axiosClient.patch(`/cart/items/${itemId}/selection`, { selected }); },
  add: async (productId: number, quantity: number) => { await axiosClient.post('/cart/items', { productId, quantity }); },
  remove: async (itemId: number) => { await axiosClient.delete(`/cart/items/${itemId}`); },
  view: async (signal: AbortSignal) => (await axiosClient.get<CartResponse>('/cart', { signal })).data,
};
