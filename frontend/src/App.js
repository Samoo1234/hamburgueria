import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useAuth } from './contexts/AuthContext';

// Componentes
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';

// Páginas
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Produtos from './pages/Produtos';
import Pedidos from './pages/Pedidos';
import DetalhePedido from './pages/DetalhePedido';
import Mesas from './pages/Mesas';
import DetalheMesa from './pages/DetalheMesa';
import NovoPedido from './pages/NovoPedido';
import Relatorios from './pages/Relatorios';
import Usuarios from './pages/Usuarios';
import Financeiro from './pages/Financeiro';
import Cozinha from './pages/Cozinha';
import Cardapio from './pages/Cardapio';

function App() {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          gap: 2,
          bgcolor: 'background.default'
        }}
      >
        <CircularProgress color="primary" size={44} thickness={4} />
        <Typography variant="body2" color="text.secondary" fontWeight={600}>
          Carregando Brasa Gourmet...
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      {currentUser && <Header />}

      <Box component="main" sx={{ flexGrow: 1, pb: 4 }}>
        <Routes>
          <Route path="/login" element={currentUser ? <Navigate to="/" replace /> : <Login />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/produtos"
            element={
              <ProtectedRoute>
                <Produtos />
              </ProtectedRoute>
            }
          />

          <Route
            path="/pedidos"
            element={
              <ProtectedRoute>
                <Pedidos />
              </ProtectedRoute>
            }
          />

          <Route
            path="/pedidos/:id"
            element={
              <ProtectedRoute>
                <DetalhePedido />
              </ProtectedRoute>
            }
          />

          <Route
            path="/mesas"
            element={
              <ProtectedRoute>
                <Mesas />
              </ProtectedRoute>
            }
          />

          <Route
            path="/mesas/:id"
            element={
              <ProtectedRoute>
                <DetalheMesa />
              </ProtectedRoute>
            }
          />

          <Route
            path="/mesas/:id/pedido"
            element={
              <ProtectedRoute>
                <NovoPedido />
              </ProtectedRoute>
            }
          />

          <Route
            path="/relatorios"
            element={
              <ProtectedRoute allowedRoles={['admin', 'gerente']}>
                <Relatorios />
              </ProtectedRoute>
            }
          />

          <Route
            path="/usuarios"
            element={
              <ProtectedRoute allowedRoles={['admin', 'gerente']}>
                <Usuarios />
              </ProtectedRoute>
            }
          />

          <Route
            path="/financeiro"
            element={
              <ProtectedRoute allowedRoles={['admin', 'gerente', 'caixa']}>
                <Financeiro />
              </ProtectedRoute>
            }
          />

          <Route
            path="/cozinha"
            element={
              <ProtectedRoute allowedRoles={['admin', 'gerente', 'cozinheiro']}>
                <Cozinha />
              </ProtectedRoute>
            }
          />

          {/* Rota pública do Cardápio Digital */}
          <Route path="/cardapio" element={<Cardapio />} />

          {/* Fallback seguro */}
          <Route path="*" element={<Navigate to={currentUser ? '/' : '/login'} replace />} />
        </Routes>
      </Box>
    </Box>
  );
}

export default App;
