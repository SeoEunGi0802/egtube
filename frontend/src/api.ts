import axios from 'axios';

export const API_BASE_URL = '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('egtube_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const status = error.response.status;
      const userStatusHeader = error.response.headers['x-user-status'];

      if (status === 401) {
        localStorage.removeItem('egtube_token');
        localStorage.removeItem('egtube_user');
        window.dispatchEvent(new Event('egtube-auth-changed'));
      } else if (status === 403 && userStatusHeader) {
        window.dispatchEvent(new CustomEvent('egtube-status-revoked', { detail: { status: userStatusHeader } }));
      }
    }
    return Promise.reject(error);
  }
);
