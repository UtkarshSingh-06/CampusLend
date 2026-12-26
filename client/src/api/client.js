import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

let refreshPromise = null;

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('campuslend_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config || {};
    const status = error.response?.status;
    const url = original.url || '';
    const skipRefresh =
      original._retry ||
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password');

    if (status === 401 && !skipRefresh) {
      try {
        refreshPromise =
          refreshPromise ||
          api.post('/auth/refresh').finally(() => {
            refreshPromise = null;
          });
        const { data } = await refreshPromise;
        localStorage.setItem('campuslend_token', data.data.token);
        original._retry = true;
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${data.data.token}`;
        return api(original);
      } catch {
        localStorage.removeItem('campuslend_token');
        if (!window.location.pathname.startsWith('/login')) {
          window.dispatchEvent(new Event('campuslend:logout'));
        }
      }
    }
    return Promise.reject(error);
  },
);

export default api;

export function getErrorMessage(err) {
  return err.response?.data?.message || err.message || 'Something went wrong';
}
