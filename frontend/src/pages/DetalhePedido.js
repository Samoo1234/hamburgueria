import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Button, Grid, Chip, Divider,
  List, CircularProgress, Alert, Dialog, DialogTitle, DialogContent,
  DialogActions, Stepper, Step, StepLabel
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Print as PrintIcon
} from '@mui/icons-material';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { imprimirCupomCozinha, imprimirContaPedido } from '../utils/printReceipt';

function DetalhePedido() {
  const [pedido, setPedido] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogAction, setDialogAction] = useState('');

  const { id } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const userRole = currentUser?.cargo || currentUser?.role;

  const fetchPedido = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setLoading(true);
      const response = await api.get(`/api/pedidos/${id}`);
      setPedido(response.data);
      setError('');
    } catch (err) {
      console.error('Erro ao buscar detalhes do pedido:', err);
      setError('Não foi possível carregar os detalhes do pedido.');
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchPedido(true);
    const interval = setInterval(() => fetchPedido(false), 30000);
    return () => clearInterval(interval);
  }, [fetchPedido]);

  const handleStatusChange = (novoStatus) => {
    setDialogAction(novoStatus);
    setDialogOpen(true);
  };

  const confirmarAcao = async () => {
    try {
      await api.patch(`/api/pedidos/${id}/status`, { status: dialogAction });
      setDialogOpen(false);
      fetchPedido(false);
    } catch (err) {
      setError(err.response?.data?.mensagem || 'Não foi possível atualizar o status do pedido.');
      setDialogOpen(false);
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

  const getStatusIndex = (status) => ({
    pendente: 0,
    em_preparo: 1,
    pronto: 2,
    entregue: 3,
    pago: 4
  }[status] ?? -1);

  const formatarData = (dataString) => {
    if (!dataString) return 'N/A';
    const d = new Date(dataString);
    return Number.isNaN(d.getTime()) ? 'N/A' : d.toLocaleString('pt-BR');
  };

  const calcularTempoDecorrido = (dataString) => {
    const data = new Date(dataString);
    if (Number.isNaN(data.getTime())) return 'N/A';
    const diffMins = Math.max(0, Math.floor((Date.now() - data.getTime()) / 60000));
    if (diffMins < 60) return `${diffMins} minutos`;
    return `${Math.floor(diffMins / 60)}h ${diffMins % 60}min`;
  };

  const podeAvancarStatus = (statusAtual) => {
    if (!userRole) return false;
    const permissoesStatus = {
      pendente: ['admin', 'gerente', 'cozinheiro'],
      em_preparo: ['admin', 'gerente', 'cozinheiro'],
      pronto: ['admin', 'gerente', 'garcom', 'caixa']
    };
    return Boolean(permissoesStatus[statusAtual]?.includes(userRole));
  };

  const podeCancelar = () => {
    if (!userRole || !pedido) return false;
    if (['admin', 'gerente'].includes(userRole)) return true;
    if (userRole === 'garcom' && pedido.status === 'pendente') return true;
    return false;
  };

  if (loading && !pedido) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!pedido) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Alert severity="error">Pedido não encontrado</Alert>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/pedidos')} sx={{ mt: 2 }}>
          Voltar para Pedidos
        </Button>
      </Container>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 3.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/pedidos')}>
          Voltar
        </Button>
        <Typography variant="h4">Pedido #{pedido.codigo}</Typography>
        <Chip label={getStatusText(pedido.status)} color={getStatusColor(pedido.status)} />
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }}>
          {error}
        </Alert>
      )}

      {pedido.status !== 'cancelado' && (
        <Paper sx={{ p: 2.5, mb: 3, borderRadius: 3 }}>
          <Stepper activeStep={getStatusIndex(pedido.status)} alternativeLabel>
            <Step><StepLabel>Pendente</StepLabel></Step>
            <Step><StepLabel>Em Preparo</StepLabel></Step>
            <Step><StepLabel>Pronto</StepLabel></Step>
            <Step><StepLabel>Entregue</StepLabel></Step>
          </Stepper>
        </Paper>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography variant="h6" gutterBottom>Informações do Pedido</Typography>
            <Divider sx={{ mb: 2 }} />

            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary">Origem</Typography>
              <Typography variant="body1" fontWeight={600}>
                {pedido.mesa?.numero ? `Mesa ${pedido.mesa.numero}` : 'Delivery / Balcão'}
              </Typography>
            </Box>

            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary">Garçom</Typography>
              <Typography variant="body1">{pedido.garcom?.nome || 'Não atribuído'}</Typography>
            </Box>

            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary">Data e Hora</Typography>
              <Typography variant="body1">{formatarData(pedido.created_at)}</Typography>
            </Box>

            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary">Tempo Decorrido</Typography>
              <Typography variant="body1">{calcularTempoDecorrido(pedido.created_at)}</Typography>
            </Box>

            {pedido.observacoes && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="caption" color="text.secondary">Observações</Typography>
                <Typography variant="body1">{pedido.observacoes}</Typography>
              </Box>
            )}

            <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {pedido.status === 'pendente' && podeAvancarStatus('pendente') && (
                <Button variant="contained" fullWidth onClick={() => handleStatusChange('em_preparo')}>
                  Iniciar Preparo
                </Button>
              )}
              {pedido.status === 'em_preparo' && podeAvancarStatus('em_preparo') && (
                <Button variant="contained" color="success" fullWidth onClick={() => handleStatusChange('pronto')}>
                  Marcar como Pronto
                </Button>
              )}
              {pedido.status === 'pronto' && podeAvancarStatus('pronto') && (
                <Button variant="contained" fullWidth onClick={() => handleStatusChange('entregue')}>
                  Confirmar Entrega
                </Button>
              )}
              {!['entregue', 'pago', 'cancelado'].includes(pedido.status) && podeCancelar() && (
                <Button variant="outlined" color="error" fullWidth onClick={() => handleStatusChange('cancelado')}>
                  Cancelar Pedido
                </Button>
              )}
            </Box>

            <Divider sx={{ my: 2.5 }} />
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Impressão Térmica (80mm)
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Button variant="outlined" fullWidth startIcon={<PrintIcon />} onClick={() => imprimirCupomCozinha(pedido)}>
                Imprimir Cozinha
              </Button>
              <Button variant="outlined" color="secondary" fullWidth startIcon={<PrintIcon />} onClick={() => imprimirContaPedido(pedido)}>
                Imprimir Conta
              </Button>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography variant="h6" gutterBottom>Itens do Pedido</Typography>
            <Divider sx={{ mb: 2 }} />

            <List>
              {(pedido.itens || []).map((item) => {
                const unit = parseFloat(item.preco_unitario) || 0;
                const qtd = Number(item.quantidade) || 1;
                const adds = Array.isArray(item.adicionais)
                  ? item.adicionais.reduce((s, a) => s + (parseFloat(a.preco) || 0), 0)
                  : 0;
                const totalItem = qtd * (unit + adds);
                return (
                  <Paper key={item.id} variant="outlined" sx={{ mb: 1.5, p: 2, borderRadius: 2.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {qtd}x {item.produto?.nome || 'Produto'}
                      </Typography>
                      <Typography variant="subtitle1" fontWeight={800} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        R$ {totalItem.toFixed(2)}
                      </Typography>
                    </Box>

                    <Typography variant="body2" color="text.secondary">
                      Preço unitário: R$ {unit.toFixed(2)}
                    </Typography>

                    {Array.isArray(item.adicionais) && item.adicionais.length > 0 && (
                      <Typography variant="caption" color="primary.dark" display="block" sx={{ mt: 0.5 }}>
                        Adicionais: {item.adicionais.map((a) => `${a.nome} (+R$ ${(parseFloat(a.preco) || 0).toFixed(2)})`).join(', ')}
                      </Typography>
                    )}

                    {item.observacoes && (
                      <Typography variant="body2" color="warning.dark" sx={{ mt: 0.8 }}>
                        Obs: {item.observacoes}
                      </Typography>
                    )}
                  </Paper>
                );
              })}
            </List>

            <Divider sx={{ my: 2 }} />

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h6">Valor Total</Typography>
              <Typography variant="h5" color="primary" fontWeight={800} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                R$ {(parseFloat(pedido.valor_total) || 0).toFixed(2)}
              </Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)}>
        <DialogTitle>
          {dialogAction === 'cancelado' ? 'Confirmar Cancelamento' : 'Confirmar Alteração de Status'}
        </DialogTitle>
        <DialogContent>
          <Typography>
            {dialogAction === 'cancelado'
              ? `Tem certeza que deseja cancelar o Pedido #${pedido.codigo}?`
              : `Tem certeza que deseja alterar o status do Pedido #${pedido.codigo} para "${getStatusText(dialogAction)}"?`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button onClick={confirmarAcao} variant="contained">Confirmar</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default DetalhePedido;
