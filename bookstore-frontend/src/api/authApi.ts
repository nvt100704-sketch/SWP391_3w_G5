import axiosClient from './axiosClient';

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone?: string;
}

export interface VerifyEmailRequest {
  email: string;
  otp: string;
}

export interface ResendOtpRequest {
  email: string;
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

  verifyEmail: async (payload: VerifyEmailRequest): Promise<MessageResponse> => {
    const response = await axiosClient.post<MessageResponse>('/auth/verify-email', payload);
    return response.data;
  },

  resendOtp: async (payload: ResendOtpRequest): Promise<MessageResponse> => {
    const response = await axiosClient.post<MessageResponse>('/auth/resend-otp', payload);
    return response.data;
  },
};
