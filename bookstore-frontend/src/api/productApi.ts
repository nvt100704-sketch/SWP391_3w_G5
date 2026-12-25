import axiosClient from './axiosClient';
import { authStorage } from '../utils/authStorage';

export interface CategoryItem {
  categoryId: number;
  name: string;
  description: string | null;
  status?: string;
  productCount: number;
}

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

export interface ProductDetail extends ProductListItem {
  description: string | null;
  authorName: string | null;
  publisherName: string | null;
  brandName: string | null;
}

export interface PagedProductResponse {
  items: ProductListItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface CategoryProductItem {
  productId: number;
  name: string;
  sellingPrice: number;
  status: string;
  availableStock: number;
}

export type ProductSortOption = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

export const productApi = {
  getCategories: async (): Promise<CategoryItem[]> => {
    const response = await axiosClient.get<CategoryItem[]>('/categories');
    return response.data.filter((c) => !c.status || c.status === 'ACTIVE');
  },

  getProducts: async (params?: {
    page?: number;
    size?: number;
    sort?: ProductSortOption;
    categoryId?: number;
    keyword?: string;
    minPrice?: number;
    maxPrice?: number;
    inStock?: boolean;
  }): Promise<PagedProductResponse> => {
    const trimmedKeyword = params?.keyword?.trim();
    const response = await axiosClient.get<PagedProductResponse>('/products', {
      params: {
        page: params?.page ?? 0,
        ...(params?.size !== undefined ? { size: params.size } : {}),
        sort: params?.sort ?? 'newest',
        ...(params?.categoryId !== undefined ? { categoryId: params.categoryId } : {}),
        ...(trimmedKeyword ? { keyword: trimmedKeyword } : {}),
        ...(params?.minPrice !== undefined ? { minPrice: params.minPrice } : {}),
        ...(params?.maxPrice !== undefined ? { maxPrice: params.maxPrice } : {}),
        ...(params?.inStock ? { inStock: true } : {}),
      },
    });
    return response.data;
  },

  getProductById: async (id: number | string): Promise<ProductDetail> => {
    const response = await axiosClient.get<ProductDetail>(`/products/${id}`);
    return response.data;
  },

  async getProductsByCategory(categoryId: number): Promise<CategoryProductItem[]> {
    const endpoint = authStorage.getUser()?.role === 'STAFF' ? '/staff/products' : '/admin/products';
    const response = await axiosClient.get(endpoint, {
      params: { categoryId, page: 0, size: 48 },
    });
    return response.data.items ?? [];
  },
};
