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
    getCategories: async (params?: {
        page?: number;
        size?: number;
        keyword?: string;
        status?: string;
    }): Promise<PagedCategoryResponse> => {
        const trimmedKeyword = params?.keyword?.trim();
        const response = await axiosClient.get<PagedCategoryResponse>('/categories/paged', {
            params: {
                page: params?.page ?? 0,
                size: params?.size ?? 10,
                ...(trimmedKeyword ? { keyword: trimmedKeyword } : {}),
                ...(params?.status ? { status: params.status } : {}),
            },
        });
        return response.data;
    },

    getActiveCategories: async (): Promise<CategoryResponse[]> => {
        const response = await axiosClient.get<CategoryResponse[]>('/categories');
        return response.data.filter((c) => c.status === 'ACTIVE');
    },

    createCategory: async (payload: CategoryRequest): Promise<CategoryResponse> => {
        const response = await axiosClient.post<CategoryResponse>('/categories', payload);
        return response.data;
    },

    updateCategory: async (
        id: number,
        payload: { name: string; description?: string; status?: string }
    ) => {
        const response = await axiosClient.put(`/categories/${id}`, payload);
        return response.data;
    },

    toggleCategoryStatus: async (id: number): Promise<CategoryResponse> => {
        const response = await axiosClient.patch<CategoryResponse>(`/categories/${id}/status`);
        return response.data;
    },

    deleteCategory: async (id: number): Promise<void> => {
        await axiosClient.delete(`/categories/${id}`);
    },
};