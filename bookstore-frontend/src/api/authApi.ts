import axiosClient from './axiosClient';

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone?: string;
}

export interface MessageResponse {
  message: string;
  email: string;
}

export const authApi = {
  register: async (payload: RegisterRequest): Promise<MessageResponse> => {
    const response = await axiosClient.post<MessageResponse>('/auth/register', payload);
    return response.data;
  },
};
