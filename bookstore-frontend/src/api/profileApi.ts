import axiosClient from './axiosClient';

export interface Profile {
  customerId: number;
  email: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  dateOfBirth: string | null;
  gender: string | null;
}

type UpdateProfileRequest = Pick<Profile, 'fullName' | 'phone' | 'address' | 'dateOfBirth' | 'gender'>;

interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export const profileApi = {
  getOwnProfile: async (): Promise<Profile> => {
    const response = await axiosClient.get<Profile>('/profile/me');
    return response.data;
  },

  updateOwnProfile: async (request: UpdateProfileRequest): Promise<Profile> => {
    const response = await axiosClient.put<Profile>('/profile/me', request);
    return response.data;
  },

  changePassword: async (request: ChangePasswordRequest): Promise<void> => {
    await axiosClient.post('/profile/me/change-password', request);
  },
};
