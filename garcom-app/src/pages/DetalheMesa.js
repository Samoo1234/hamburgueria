import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Button, Grid, Chip, Divider,
  List, ListItem, ListItemText, CircularProgress, Alert
} from '@mui/material';
import {
  RestaurantMenu as RestaurantMenuIcon,
  ArrowBack as ArrowBackIcon,
  CheckCircle as CheckCircleIcon
} from '@mui/icons-material';
import api from '../services/api';

function DetalheMesa() {
  const [mesa, setMesa] = useState(null);
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { id } = useParams();
  const navigate = useNavigate();

  const fetchMesaEPedidos = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setLoading(true);
      const [mesaResponse, pedidosResponse] = await Promise.all([
        api.get(`/api/mesas/${id}`),
        api.get(`/api/pedidos/mesa/${id}`)
      ]);
      setMesa(mesaResponse.data);
      setPedidos(Array.isArray(pedidosResponse.data) ? pedidosResponse.data : []);
      setError('');
    } catch (err) {
      setError('Não foi possível carregar os detalhes da mesa.');
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchMesaEPedidos(true);
    const interval = setInterval(() => fetchMesaEPedidos(false), 30000);
    return () => clearInterval(interval);
  }, [fetchMesaEPedidos]);

  const handleMarcarEntregue = async (pedidoId) => {
    try {
      await api.patch(`/api/pedidos/${pedidoId}/status`, { status: 'entregue' });
      fetchMesaEPedidos(false);
    } catch (err) {
      setError(err.response?.data?.mensagem || 'Não foi possível confirmar a entrega.');
    }
  };

  const getStatusColor = (status) => ({
    livre: 'success',
    ocupada: 'warning',
    reservada: 'info',
    aguardando_atendimento: 'error',
    em_atendimento: 'primary'
  }[status] || 'default');

  const getStatusText = (status) => ({
    livre: 'Livre',
    ocupada: 'Ocupada',
    reservada: 'Reservada',
    aguardando_atendimento: 'Aguardando',
    em_atendimento: 'Em Atendimento'
  }[status] || status);

  const getPedidoStatusColor = (status) => ({
    pendente: 'warning',
    em_preparo: 'info',
    pronto: 'success',
    entregue: 'default',
    pago: 'success',
    cancelado: 'error'
  }[status] || 'default');

  const getPedidoStatusText = (status) => ({
    pendente: 'Pendente',
    em_preparo: 'Em Preparo',
    pronto: 'Pronto',
    entregue: 'Entregue',
    pago: 'Pago',
    cancelado: 'Cancelado'
  }[status] || status);

  const formatarData = (dataString) => {
    if (!dataString) return 'N/A';
    const d = new Date(dataString);
    return Number.isNaN(d.getTime()) ? 'N/A' : d.toLocaleString('pt-BR');
  };

  const calcularTempoOcupacao = () => {
    if (!mesa?.tempo_ocupacao_inicio) return 'N/A';
    const inicio = new Date(mesa.tempo_ocupacao_inicio);
    if (Number.isNaN(inicio.getTime())) return 'N/A';
    const diffMins = Math.max(0, Math.floor((Date.now() - inicio.getTime()) / 60000));
    return `${Math.floor(diffMins / 60)}h ${diffMins % 60}min`;
  };

  const calcularValorTotal = () =>
    pedidos
      .filter((p) => p.status !== 'cancelado')
      .reduce((total, pedido) => total + (parseFloat(pedido.valor_total) || 0), 0);

  if (loading && !mesa) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!mesa) {
    return (
      <Container maxWidth="sm" sx={{ py: 3 }}>
        <Alert severity="error">Mesa não encontrada</Alert>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/')} sx={{ mt: 2 }}>
          Voltar para Mesas
        </Button>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/')}>
          Voltar
        </Button>
        <Typography variant="h5" fontWeight={800}>Mesa {mesa.numero}</Typography>
        <Chip label={getStatusText(mesa.status)} color={getStatusColor(mesa.status)} size="small" />
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography variant="subtitle1" fontWeight={800} gutterBottom>Resumo da Mesa</Typography>
            <Divider sx={{ mb: 2 }} />
            <Box sx={{ mb: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Capacidade</Typography>
              <Typography variant="body1" fontWeight={600}>{mesa.capacidade} pessoas</Typography>
            </Box>
            <Box sx={{ mb: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Garçom</Typography>
              <Typography variant="body1">{mesa.garcom?.nome || 'Nenhum'}</Typography>
            </Box>
            <Box sx={{ mb: 2.5 }}>
              <Typography variant="caption" color="text.secondary">Tempo de Ocupação</Typography>
              <Typography variant="body1">{calcularTempoOcupacao()}</Typography>
            </Box>

            <Button
              variant="contained"
              fullWidth
              size="large"
              startIcon={<RestaurantMenuIcon />}
              onClick={() => navigate(`/mesas/${id}/novo-pedido`)}
            >
              Novo Pedido
            </Button>
          </Paper>
        </Grid>

        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography variant="subtitle1" fontWeight={800} gutterBottom>
              Pedidos da Mesa ({pedidos.length})
            </Typography>
            <Divider sx={{ mb: 2 }} />

            {pedidos.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                Nenhum pedido registrado para esta mesa.
              </Typography>
            ) : (
              <>
                <List sx={{ p: 0 }}>
                  {pedidos.map((pedido) => (
                    <Paper key={pedido.id} variant="outlined" sx={{ mb: 2, p: 2, borderRadius: 2.5 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                        <Typography variant="subtitle2" fontWeight={800}>Pedido #{pedido.codigo}</Typography>
                        <Chip
                          label={getPedidoStatusText(pedido.status)}
                          color={getPedidoStatusColor(pedido.status)}
                          size="small"
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {formatarData(pedido.created_at)}
                      </Typography>

                      <Divider sx={{ my: 1 }} />

                      <List dense sx={{ py: 0 }}>
                        {(pedido.itens || []).map((item) => {
                          const unit = parseFloat(item.preco_unitario) || 0;
                          const qtd = Number(item.quantidade) || 1;
                          return (
                            <ListItem key={item.id} sx={{ px: 0 }}>
                              <ListItemText
                                primary={`${qtd}x ${item.produto?.nome || 'Item'}`}
                                secondary={`R$ ${(unit * qtd).toFixed(2)}`}
                              />
                            </ListItem>
                          );
                        })}
                      </List>

                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                        <Typography variant="subtitle2" fontWeight={700}>Total</Typography>
                        <Typography variant="subtitle1" fontWeight={800} color="primary">
                          R$ {(parseFloat(pedido.valor_total) || 0).toFixed(2)}
                        </Typography>
                      </Box>

                      {pedido.status === 'pronto' && (
                        <Button
                          fullWidth
                          variant="contained"
                          color="success"
                          size="small"
                          startIcon={<CheckCircleIcon />}
                          sx={{ mt: 1.5 }}
                          onClick={() => handleMarcarEntregue(pedido.id)}
                        >
                          Confirmar Entrega na Mesa
                        </Button>
                      )}
                    </Paper>
                  ))}
                </List>

                <Divider sx={{ my: 2 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="h6">Total da Mesa</Typography>
                  <Typography variant="h5" color="primary" fontWeight={800}>
                    R$ {calcularValorTotal().toFixed(2)}
                  </Typography>
                </Box>
              </>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}

export default DetalheMesa;
