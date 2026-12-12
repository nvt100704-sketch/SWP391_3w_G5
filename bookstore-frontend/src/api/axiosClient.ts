import axios from 'axios';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

export interface ApiErrorResponse {
  status: number;
  message: string;
  errors?: Record<string, string>;
}

export default axiosClient;
