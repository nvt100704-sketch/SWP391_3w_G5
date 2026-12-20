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

const pendingViews = new Map<number, Promise<CartResponse>>();

export const cartApi = {
  count: async () => (await axiosClient.get<number>('/cart/count')).data,
  updateQuantity: async (itemId: number, quantity: number) => { await axiosClient.patch(`/cart/items/${itemId}/quantity`, { quantity }); },
  selectAll: async (selected: boolean) => (await axiosClient.patch<CartResponse>('/cart/items/selection', { selected })).data,
  select: async (itemId: number, selected: boolean) => { await axiosClient.patch(`/cart/items/${itemId}/selection`, { selected }); },
  add: async (productId: number, quantity: number) => { await axiosClient.post('/cart/items', { productId, quantity }); window.dispatchEvent(new Event('cart-changed')); },
  remove: async (itemId: number) => { await axiosClient.delete(`/cart/items/${itemId}`); window.dispatchEvent(new Event('cart-changed')); },
  view: (customerId: number) => {
    const pending = pendingViews.get(customerId);
    if (pending) return pending;
    const request = axiosClient.get<CartResponse>('/cart').then(response => response.data)
      .finally(() => pendingViews.delete(customerId));
    pendingViews.set(customerId, request);
    return request;
  },
};
