import React, { useState, useEffect, useCallback } from 'react';
import {
  Container, Box, Typography, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Button,
  CircularProgress, Alert, IconButton, Tabs, Tab, Tooltip
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  PlayArrow as PlayArrowIcon,
  Cancel as CancelIcon,
  Receipt as ReceiptIcon
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const TAB_ENDPOINTS = [
  '/api/pedidos',
  '/api/pedidos/status/pendente',
  '/api/pedidos/status/em_preparo',
  '/api/pedidos/status/pronto',
  '/api/pedidos/status/entregue',
  '/api/pedidos/status/cancelado'
];

function Pedidos() {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tabValue, setTabValue] = useState(0);

  const navigate = useNavigate();

  const fetchPedidos = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setLoading(true);
      const endpoint = TAB_ENDPOINTS[tabValue] || '/api/pedidos';
      const response = await api.get(endpoint);
      setPedidos(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      console.error('Erro ao buscar pedidos:', err);
      setError('Não foi possível carregar os pedidos. Tente novamente.');
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [tabValue]);

  useEffect(() => {
    fetchPedidos(true);
    const interval = setInterval(() => fetchPedidos(false), 30000);
    return () => clearInterval(interval);
  }, [fetchPedidos]);

  const handleStatusChange = async (pedidoId, novoStatus) => {
    try {
      await api.patch(`/api/pedidos/${pedidoId}/status`, { status: novoStatus });
      fetchPedidos(false);
    } catch (err) {
      setError(err.response?.data?.mensagem || 'Erro ao atualizar status do pedido.');
    }
  };

  const handleCancelarPedido = async (pedidoId) => {
    if (window.confirm('Tem certeza que deseja cancelar este pedido?')) {
      try {
        await api.patch(`/api/pedidos/${pedidoId}/cancelar`);
        fetchPedidos(false);
      } catch (err) {
        setError(err.response?.data?.mensagem || 'Erro ao cancelar pedido.');
      }
    }
  };

  const getStatusColor = (status) => ({
    pendente: 'warning',
    em_preparo: 'info',
    pronto: 'success',
    entregue: 'default',
    pago: 'success',
    cancelado: 'error'
  }[status] || 'default');

  const getStatusText = (status) => ({
    pendente: 'Pendente',
    em_preparo: 'Em Preparo',
    pronto: 'Pronto',
    entregue: 'Entregue',
    pago: 'Pago',
    cancelado: 'Cancelado'
  }[status] || status);

  const formatarData = (dataString) => {
    if (!dataString) return 'N/A';
    const data = new Date(dataString);
    return Number.isNaN(data.getTime()) ? 'N/A' : data.toLocaleString('pt-BR');
  };

  if (loading && pedidos.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 3.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
        <ReceiptIcon color="primary" sx={{ fontSize: 32 }} />
        <Box>
          <Typography variant="h4" sx={{ lineHeight: 1.1 }}>Pedidos</Typography>
          <Typography variant="body2" color="text.secondary">
            Acompanhe o fluxo da cozinha e entregas em tempo real
          </Typography>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Paper sx={{ mb: 3, px: 1.5 }}>
        <Tabs
          value={tabValue}
          onChange={(e, v) => setTabValue(v)}
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab label="Todos" />
          <Tab label="Pendentes" />
          <Tab label="Em Preparo" />
          <Tab label="Prontos" />
          <Tab label="Entregues" />
          <Tab label="Cancelados" />
        </Tabs>
      </Paper>

      <TableContainer component={Paper} sx={{ borderRadius: 3 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Código</TableCell>
              <TableCell>Mesa</TableCell>
              <TableCell>Garçom</TableCell>
              <TableCell>Valor</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Data/Hora</TableCell>
              <TableCell align="right">Ações</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pedidos.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                  Nenhum pedido encontrado nesta aba.
                </TableCell>
              </TableRow>
            ) : (
              pedidos.map((pedido) => (
                <TableRow key={pedido.id}>
                  <TableCell sx={{ fontWeight: 700 }}>#{pedido.codigo}</TableCell>
                  <TableCell>{pedido.mesa ? `Mesa ${pedido.mesa.numero}` : 'Delivery'}</TableCell>
                  <TableCell>{pedido.garcom?.nome || 'N/A'}</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    R$ {(parseFloat(pedido.valor_total) || 0).toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <Chip label={getStatusText(pedido.status)} color={getStatusColor(pedido.status)} size="small" />
                  </TableCell>
                  <TableCell>{formatarData(pedido.created_at)}</TableCell>
                  <TableCell align="right">
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                      <Tooltip title="Ver detalhes">
                        <IconButton size="small" onClick={() => navigate(`/pedidos/${pedido.id}`)}>
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>

                      {pedido.status === 'pendente' && (
                        <>
                          <Tooltip title="Iniciar preparo">
                            <IconButton size="small" color="primary" onClick={() => handleStatusChange(pedido.id, 'em_preparo')}>
                              <PlayArrowIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Cancelar pedido">
                            <IconButton size="small" color="error" onClick={() => handleCancelarPedido(pedido.id)}>
                              <CancelIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}

                      {pedido.status === 'em_preparo' && (
                        <Button size="small" variant="outlined" color="success" onClick={() => handleStatusChange(pedido.id, 'pronto')}>
                          Pronto
                        </Button>
                      )}

                      {pedido.status === 'pronto' && (
                        <Button size="small" variant="outlined" color="primary" onClick={() => handleStatusChange(pedido.id, 'entregue')}>
                          Entregar
                        </Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
}

export default Pedidos;
