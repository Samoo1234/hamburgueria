import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3333';

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor para injetar o token mais recente em cada requisição
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers['x-auth-token'] = token;
    } else {
      delete config.headers['x-auth-token'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor para tratar 401 sem quebrar a tela de Login nem o Cardápio público
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isLoginRequest = requestUrl.includes('/api/usuarios/login');
    const isPublicRoute = ['/login', '/cardapio'].includes(window.location.pathname);

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem('authToken');
      delete api.defaults.headers.common['x-auth-token'];
      if (!isPublicRoute) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
