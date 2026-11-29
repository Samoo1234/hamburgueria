import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useAuth } from './contexts/AuthContext';

import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/Login';
import Mesas from './pages/Mesas';
import DetalheMesa from './pages/DetalheMesa';
import NovoPedido from './pages/NovoPedido';
import Perfil from './pages/Perfil';

function App() {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100vh', gap: 2 }}>
        <CircularProgress />
        <Typography variant="body2" color="text.secondary" fontWeight={600}>
          Carregando Brasa Garçom...
        </Typography>
      </Box>
    );
  }

  return (
    <Router>
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', pb: currentUser ? 10 : 0 }}>
        {currentUser && <Header />}

        <Routes>
          <Route path="/login" element={currentUser ? <Navigate to="/" replace /> : <Login />} />

          <Route
            path="/"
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
            path="/mesas/:id/novo-pedido"
            element={
              <ProtectedRoute>
                <NovoPedido />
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
            path="/perfil"
            element={
              <ProtectedRoute>
                <Perfil />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Box>
    </Router>
  );
}

export default App;
