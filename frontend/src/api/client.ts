import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_BASE as string | undefined) ?? 'http://localhost:8000';

export const api = axios.create({
  baseURL: `${baseURL}/api`,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && window.location.pathname !== '/login') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export function parseError(err: any): string {
  if (!err) return '';
  const detail = err.response?.data?.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((d: any) => {
        const field = d.loc && d.loc.length > 1 ? d.loc.slice(1).join('.') : '';
        return `${field ? field + ': ' : ''}${d.msg || 'Validation error'}`;
      })
      .join(', ');
  }
  if (detail && typeof detail === 'object') {
    return JSON.stringify(detail);
  }
  return err.response?.data?.message || err.message || 'An unknown error occurred.';
}
