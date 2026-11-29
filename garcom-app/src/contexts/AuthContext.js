import React, { createContext, useState, useEffect, useContext, useMemo, useCallback } from 'react';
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
        const token = localStorage.getItem('garcomToken');
        if (!token) {
          if (ativo) setCurrentUser(null);
          return;
        }

        const response = await api.get('/api/usuarios/verificar-token');
        if (ativo) {
          if (response.data?.valido && response.data?.usuario) {
            const usuario = response.data.usuario;
            localStorage.setItem('garcomUser', JSON.stringify(usuario));
            setCurrentUser(usuario);
          } else {
            localStorage.removeItem('garcomToken');
            localStorage.removeItem('garcomUser');
            setCurrentUser(null);
          }
        }
      } catch {
        if (ativo) {
          localStorage.removeItem('garcomToken');
          localStorage.removeItem('garcomUser');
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
      const roleEfetivo = usuario.role || usuario.cargo;

      if (!['garcom', 'admin', 'gerente'].includes(roleEfetivo)) {
        throw new Error('Acesso permitido apenas para garçons e gerência');
      }

      localStorage.setItem('garcomToken', token);
      localStorage.setItem('garcomUser', JSON.stringify(usuario));
      setCurrentUser(usuario);
      return usuario;
    } catch (err) {
      const mensagem = err.response?.data?.mensagem || err.message || 'Erro ao fazer login';
      setError(mensagem);
      throw new Error(mensagem);
    }
  }, []);

  const updateUser = useCallback((updatedFields) => {
    setCurrentUser((prev) => {
      const next = { ...(prev || {}), ...updatedFields };
      localStorage.setItem('garcomUser', JSON.stringify(next));
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('garcomToken');
    localStorage.removeItem('garcomUser');
    setCurrentUser(null);
  }, []);

  const value = useMemo(
    () => ({
      currentUser,
      loading,
      login,
      logout,
      updateUser,
      error
    }),
    [currentUser, loading, login, logout, updateUser, error]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
