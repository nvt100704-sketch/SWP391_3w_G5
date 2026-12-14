import axiosClient from './axiosClient';
import { authStorage, AuthUser } from '../utils/authStorage';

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

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse extends AuthUser {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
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

  login: async (payload: LoginRequest): Promise<LoginResponse> => {
    const response = await axiosClient.post<LoginResponse>('/auth/login', payload);
    return response.data;
  },

  logout: async (): Promise<void> => {
    try {
      if (authStorage.getToken()) {
        await axiosClient.post<MessageResponse>('/auth/logout');
      }
    } finally {
      authStorage.clearSession();
    }
  },

  forgotPassword: async (payload: ForgotPasswordRequest): Promise<MessageResponse> => {
    const response = await axiosClient.post<MessageResponse>('/auth/forgot-password', payload);
    return response.data;
  },

  resetPassword: async (payload: ResetPasswordRequest): Promise<MessageResponse> => {
    const response = await axiosClient.post<MessageResponse>('/auth/reset-password', payload);
    return response.data;
  },
};
