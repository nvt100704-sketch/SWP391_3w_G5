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
  list: async (keyword: string, page: number, signal: AbortSignal) =>
    (await axiosClient.get<InventoryPage>('/inventory', { params: { keyword, page }, signal })).data,
};
