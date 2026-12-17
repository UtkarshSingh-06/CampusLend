import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('campuslend_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('campuslend_token');
      if (!window.location.pathname.startsWith('/login')) {
        window.dispatchEvent(new Event('campuslend:logout'));
      }
    }
    return Promise.reject(error);
  },
);

export default api;

export function getErrorMessage(err) {
  return err.response?.data?.message || err.message || 'Something went wrong';
}