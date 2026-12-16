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
    status?: 'ACTIVE' | 'INACTIVE';
}

export const categoryApi = {
    getCategories: async (params?: { page?: number; size?: number }): Promise<PagedCategoryResponse> => {
        const response = await axiosClient.get<PagedCategoryResponse>('/categories/paged', {
            params: {
                page: params?.page ?? 0,
                size: params?.size ?? 10,
            },
        });
        return response.data;
    },

    getActiveCategories: async (): Promise<CategoryResponse[]> => {
        const response = await axiosClient.get<CategoryResponse[]>('/categories');
        return response.data;
    },

    createCategory: async (payload: CategoryRequest): Promise<CategoryResponse> => {
        const response = await axiosClient.post<CategoryResponse>('/categories', payload);
        return response.data;
    },

    updateCategory: async (
        id: number,
        payload: CategoryRequest
    ): Promise<CategoryResponse> => {
        const response = await axiosClient.put<CategoryResponse>(`/categories/${id}`, payload);
        return response.data;
    },

    deleteCategory: async (id: number): Promise<void> => {
        await axiosClient.delete(`/categories/${id}`);
    },
};