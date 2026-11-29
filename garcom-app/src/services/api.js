import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3333';

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('garcomToken');
    if (token) {
      config.headers['x-auth-token'] = token;
    } else {
      delete config.headers['x-auth-token'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isLoginRequest = (error.config?.url || '').includes('/api/usuarios/login');

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem('garcomToken');
      localStorage.removeItem('garcomUser');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
