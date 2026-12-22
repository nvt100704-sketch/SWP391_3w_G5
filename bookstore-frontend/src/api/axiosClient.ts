import axios from 'axios';
import { authStorage } from '../utils/authStorage';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

axiosClient.interceptors.request.use((config) => {
  const token = authStorage.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Revoked or expired authenticated sessions are cleared on the next authenticated API call.
// Do not clear a newer login because of a delayed response from an older token.
axiosClient.interceptors.response.use(response => response, error => {
  const current = authStorage.getToken();
  const sent = error.config?.headers?.Authorization;
  const role = authStorage.getUser()?.role;
  const isLoginRequest = String(error.config?.url ?? '').includes('/auth/login');
  if (
    !isLoginRequest &&
    (role === 'CUSTOMER' || role === 'ADMIN' || role === 'STAFF') &&
    error.response?.status === 401 &&
    current &&
    sent === `Bearer ${current}`
  ) {
    authStorage.clearSession();
  }
  return Promise.reject(error);
});

export interface ApiErrorResponse {
  status: number;
  message: string;
  errors?: Record<string, string>;
}

export default axiosClient;
