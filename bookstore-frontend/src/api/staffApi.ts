import axiosClient from './axiosClient';

export type StaffStatus = 'ACTIVE' | 'INACTIVE';

export interface StaffResponse {
  staffId: number;
  email: string;
  status: StaffStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PagedStaffResponse {
  items: StaffResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface StaffListParams {
  page?: number;
  size?: number;
  keyword?: string;
  status?: string;
}

export const staffApi = {
  async getStaffAccounts(params: StaffListParams = {}): Promise<PagedStaffResponse> {
    const response = await axiosClient.get<PagedStaffResponse>('/admin/staff', {
      params: {
        page: params.page ?? 0,
        size: params.size ?? 10,
        keyword: params.keyword || undefined,
        status: params.status || undefined,
      },
    });
    return response.data;
  },

  async getStaffDetail(staffId: number): Promise<StaffResponse> {
    const response = await axiosClient.get<StaffResponse>(`/admin/staff/${staffId}`);
    return response.data;
  },
};