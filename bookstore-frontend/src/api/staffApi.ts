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

export interface StaffDetail {
  staffId: number;
  email: string;
  status: StaffStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  managedByAdminId: number | null;
  managedByAdminEmail: string | null;
}

export interface CreateStaffRequest {
  email: string;
  password: string;
}

export interface UpdateStaffStatusRequest {
  status: StaffStatus;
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

  async getStaffDetail(staffId: number): Promise<StaffDetail> {
    const response = await axiosClient.get<StaffDetail>(`/admin/staff/${staffId}`);
    return response.data;
  },

  async createStaff(payload: CreateStaffRequest): Promise<StaffResponse> {
    const response = await axiosClient.post<StaffResponse>('/admin/staff', payload);
    return response.data;
  },

  async updateStaffStatus(staffId: number, payload: UpdateStaffStatusRequest): Promise<StaffResponse> {
    const response = await axiosClient.patch<StaffResponse>(`/admin/staff/${staffId}/status`, payload);
    return response.data;
  },
};