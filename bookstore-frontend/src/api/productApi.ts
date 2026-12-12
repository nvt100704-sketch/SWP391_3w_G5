import axiosClient from './axiosClient';

export interface ProductListItem {
  productId: number;
  name: string;
  productType: string;
  categoryId: number;
  categoryName: string;
  sellingPrice: number;
  imageUrl: string | null;
  status: 'ACTIVE' | 'OUT_OF_STOCK' | string;
  availableStock: number;
}

export interface PagedProductResponse {
  items: ProductListItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type ProductSortOption = 'newest' | 'price_asc' | 'price_desc';

export const productApi = {
  getProducts: async (params?: {
    page?: number;
    size?: number;
    sort?: ProductSortOption;
  }): Promise<PagedProductResponse> => {
    const response = await axiosClient.get<PagedProductResponse>('/products', {
      params: {
        page: params?.page ?? 0,
        size: params?.size ?? 12,
        sort: params?.sort ?? 'newest',
      },
    });
    return response.data;
  },
};
