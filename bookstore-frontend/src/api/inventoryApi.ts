import axiosClient from './axiosClient';

export interface InventoryItem {
  productId: number;
  name: string;
  status: string;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export interface InventoryPage {
  content: InventoryItem[];
  number: number;
  totalPages: number;
  totalElements: number;
}

export const inventoryApi = {
  importStock: async (productId: number, quantity: number, note: string) => {
    await axiosClient.post(`/inventory/${productId}/receipts`, { quantity, note });
  },
  list: async (keyword: string, page: number, signal: AbortSignal) =>
    (await axiosClient.get<InventoryPage>('/inventory', { params: { keyword, page }, signal })).data,
};
