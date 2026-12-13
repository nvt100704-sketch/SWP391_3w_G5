import axiosClient from './axiosClient';

export interface CategoryResponse {
  categoryId: number;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PagedCategoryResponse {
  items: CategoryResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface CategoryRequest {
  name: string;
  description?: string;
}

export const categoryApi = {
  // UC-26.1: View paginated categories
  getCategories: async (params?: { page?: number; size?: number }): Promise<PagedCategoryResponse> => {
    const response = await axiosClient.get<PagedCategoryResponse>('/categories', {
      params: {
        page: params?.page ?? 0,
        size: params?.size ?? 10,
      },
    });
    return response.data;
  },

  // UC-26.1: View active categories (for sidebar/dropdowns)
  getActiveCategories: async (): Promise<CategoryResponse[]> => {
    const response = await axiosClient.get<CategoryResponse[]>('/categories/active');
    return response.data;
  },

  // UC-26.2: Create new category
  createCategory: async (payload: CategoryRequest): Promise<CategoryResponse> => {
    const response = await axiosClient.post<CategoryResponse>('/categories', payload);
    return response.data;
  },
};