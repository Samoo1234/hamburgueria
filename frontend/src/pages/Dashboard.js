import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Grid, Card, CardContent, Typography, Box,
  CircularProgress, Alert, Paper, Chip, Button, Divider
} from '@mui/material';
import {
  Restaurant as RestaurantIcon,
  Receipt as ReceiptIcon,
  TableBar as TableBarIcon,
  AttachMoney as MoneyIcon,
  SoupKitchen as SoupKitchenIcon,
  ArrowForward as ArrowForwardIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

const STATUS_PEDIDO_COLORS = {
  pendente: 'warning',
  em_preparo: 'info',
  pronto: 'success',
  entregue: 'default',
  pago: 'success',
  cancelado: 'error'
};

const STATUS_PEDIDO_LABELS = {
  pendente: 'Pendente',
  em_preparo: 'Em Preparo',
  pronto: 'Pronto',
  entregue: 'Entregue',
  pago: 'Pago',
  cancelado: 'Cancelado'
};

function Dashboard() {
  const [stats, setStats] = useState({
    pedidosHoje: 0,
    mesasOcupadas: 0,
    produtosAtivos: 0,
    faturamentoHoje: 0,
    caixaAberto: false,
    saldoCaixa: 0,
    pedidosRecentes: [],
    mesasAtivas: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const userRole = currentUser?.cargo || currentUser?.role;
  const canSeeFinance = ['admin', 'gerente', 'caixa'].includes(userRole);

  const fetchStats = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setLoading(true);
      const response = await api.get('/api/financeiro/dashboard');
      const d = response.data || {};
      setStats({
        pedidosHoje: Number(d.pedidosHoje) || 0,
        mesasOcupadas: Number(d.mesasOcupadas) || 0,
        produtosAtivos: Number(d.produtosAtivos) || 0,
        faturamentoHoje: Number(d.faturamentoHoje) || 0,
        caixaAberto: Boolean(d.caixaAberto),
        saldoCaixa: Number(d.saldoCaixa) || 0,
        pedidosRecentes: Array.isArray(d.pedidosRecentes) ? d.pedidosRecentes : [],
        mesasAtivas: Array.isArray(d.mesasAtivas) ? d.mesasAtivas : []
      });
      setError('');
    } catch (err) {
      console.error('Erro ao buscar estatísticas:', err);
      setError('Não foi possível carregar as estatísticas do painel.');
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats(true);
    const interval = setInterval(() => fetchStats(false), 60000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const kpiCards = [
    {
      title: 'Pedidos Hoje',
      value: stats.pedidosHoje,
      icon: <ReceiptIcon sx={{ fontSize: 26, color: '#EA580C' }} />,
      bg: '#FFF7ED',
      border: '#FED7AA',
      action: () => navigate('/pedidos')
    },
    {
      title: 'Mesas Ocupadas',
      value: stats.mesasOcupadas,
      icon: <TableBarIcon sx={{ fontSize: 26, color: '#0284C7' }} />,
      bg: '#F0F9FF',
      border: '#BAE6FD',
      action: () => navigate('/mesas')
    },
    {
      title: 'Produtos Ativos',
      value: stats.produtosAtivos,
      icon: <RestaurantIcon sx={{ fontSize: 26, color: '#7C3AED' }} />,
      bg: '#F5F3FF',
      border: '#DDD6FE',
      action: () => navigate('/produtos')
    },
    ...(canSeeFinance
      ? [
          {
            title: 'Faturamento Hoje',
            value: `R$ ${stats.faturamentoHoje.toFixed(2)}`,
            icon: <MoneyIcon sx={{ fontSize: 26, color: '#16A34A' }} />,
            bg: '#F0FDF4',
            border: '#BBF7D0',
            action: () => navigate('/financeiro')
          }
        ]
      : [])
  ];

  return (
    <Container maxWidth="xl" sx={{ py: 3.5 }}>
      {/* Header do Dashboard */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
          mb: 3.5
        }}
      >
        <Box>
          <Typography variant="h4" gutterBottom sx={{ mb: 0.5 }}>
            Olá, {currentUser?.nome?.split(' ')[0] || 'Equipe'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Visão em tempo real do salão, pedidos e operação da Brasa Gourmet
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.2, flexWrap: 'wrap' }}>
          <Chip
            label={stats.caixaAberto ? 'Caixa Aberto' : 'Caixa Fechado'}
            color={stats.caixaAberto ? 'success' : 'default'}
            variant={stats.caixaAberto ? 'filled' : 'outlined'}
          />
          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshIcon />}
            onClick={() => fetchStats(false)}
          >
            Atualizar
          </Button>
          <Button
            variant="contained"
            size="small"
            startIcon={<SoupKitchenIcon />}
            onClick={() => navigate('/cozinha')}
          >
            Abrir Cozinha
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* KPIs */}
      <Grid container spacing={2.5} sx={{ mb: 3.5 }}>
        {kpiCards.map((card) => (
          <Grid item xs={12} sm={6} md={canSeeFinance ? 3 : 4} key={card.title}>
            <Card
              onClick={card.action}
              sx={{
                cursor: 'pointer',
                '&:hover': { transform: 'translateY(-3px)', borderColor: 'primary.light' }
              }}
            >
              <CardContent sx={{ p: 2.8 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="body2" color="text.secondary" fontWeight={600}>
                    {card.title}
                  </Typography>
                  <Box
                    sx={{
                      width: 46,
                      height: 46,
                      borderRadius: 3,
                      bgcolor: card.bg,
                      border: `1px solid ${card.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {card.icon}
                  </Box>
                </Box>
                <Typography
                  variant="h4"
                  sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 800 }}
                >
                  {card.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Pedidos Recentes & Mesas Ativas */}
      <Grid container spacing={3}>
        <Grid item xs={12} lg={7}>
          <Paper sx={{ p: 3, borderRadius: 4, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">Pedidos Recentes</Typography>
              <Button size="small" endIcon={<ArrowForwardIcon />} onClick={() => navigate('/pedidos')}>
                Ver todos
              </Button>
            </Box>
            <Divider sx={{ mb: 2 }} />
            {stats.pedidosRecentes.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                Nenhum pedido registrado ainda.
              </Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.2 }}>
                {stats.pedidosRecentes.map((pedido) => (
                  <Box
                    key={pedido.id}
                    onClick={() => navigate(`/pedidos/${pedido.id}`)}
                    sx={{
                      p: 1.6,
                      borderRadius: 2.5,
                      border: '1px solid #E7E5E4',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      transition: 'background-color 0.15s',
                      '&:hover': { bgcolor: '#FAF7F2' }
                    }}
                  >
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>
                        #{pedido.codigo || '—'} • {pedido.mesa?.numero ? `Mesa ${pedido.mesa.numero}` : 'Delivery'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {pedido.created_at ? new Date(pedido.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Typography variant="subtitle2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        R$ {(parseFloat(pedido.valor_total) || 0).toFixed(2)}
                      </Typography>
                      <Chip
                        size="small"
                        label={STATUS_PEDIDO_LABELS[pedido.status] || pedido.status}
                        color={STATUS_PEDIDO_COLORS[pedido.status] || 'default'}
                      />
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} lg={5}>
          <Paper sx={{ p: 3, borderRadius: 4, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">Mesas Ativas</Typography>
              <Button size="small" endIcon={<ArrowForwardIcon />} onClick={() => navigate('/mesas')}>
                Ver salão
              </Button>
            </Box>
            <Divider sx={{ mb: 2 }} />
            {stats.mesasAtivas.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                Todas as mesas estão livres no momento.
              </Typography>
            ) : (
              <Grid container spacing={1.5}>
                {stats.mesasAtivas.map((mesa) => (
                  <Grid item xs={6} key={mesa.id}>
                    <Box
                      onClick={() => navigate(`/mesas/${mesa.id}`)}
                      sx={{
                        p: 1.8,
                        borderRadius: 3,
                        border: '1px solid #FED7AA',
                        bgcolor: '#FFF7ED',
                        cursor: 'pointer',
                        transition: 'transform 0.15s',
                        '&:hover': { transform: 'translateY(-2px)' }
                      }}
                    >
                      <Typography variant="subtitle1" fontWeight={800}>
                        Mesa {mesa.numero}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {mesa.garcom?.nome || 'Sem garçom'}
                      </Typography>
                      <Chip
                        size="small"
                        label={mesa.status === 'aguardando_atendimento' ? 'Aguardando' : 'Em uso'}
                        color={mesa.status === 'aguardando_atendimento' ? 'warning' : 'primary'}
                        sx={{ mt: 1, height: 22 }}
                      />
                    </Box>
                  </Grid>
                ))}
              </Grid>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}

export default Dashboard;
