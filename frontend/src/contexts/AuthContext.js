import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ativo = true;

    async function checkAuth() {
      try {
        const token = localStorage.getItem('authToken');
        if (token) {
          api.defaults.headers.common['x-auth-token'] = token;
          const response = await api.get('/api/usuarios/verificar-token');
          if (ativo) {
            if (response.data?.valido && response.data?.usuario) {
              setCurrentUser(response.data.usuario);
            } else {
              localStorage.removeItem('authToken');
              delete api.defaults.headers.common['x-auth-token'];
              setCurrentUser(null);
            }
          }
        }
      } catch (err) {
        if (ativo) {
          localStorage.removeItem('authToken');
          delete api.defaults.headers.common['x-auth-token'];
          setCurrentUser(null);
        }
      } finally {
        if (ativo) setLoading(false);
      }
    }

    checkAuth();
    return () => {
      ativo = false;
    };
  }, []);

  const login = useCallback(async (email, senha) => {
    try {
      setError('');
      const response = await api.post('/api/usuarios/login', { email, senha });
      const { token, usuario } = response.data;

      localStorage.setItem('authToken', token);
      api.defaults.headers.common['x-auth-token'] = token;
      setCurrentUser(usuario);
      return usuario;
    } catch (err) {
      const mensagem = err.response?.data?.mensagem || 'Email ou senha inválidos.';
      setError(mensagem);
      throw new Error(mensagem);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('authToken');
    delete api.defaults.headers.common['x-auth-token'];
    setCurrentUser(null);
  }, []);

  const value = useMemo(
    () => ({
      currentUser,
      loading,
      login,
      logout,
      error
    }),
    [currentUser, loading, login, logout, error]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
