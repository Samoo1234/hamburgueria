import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Container, Box, Typography, Paper, Grid, Card, CardContent, Chip, Button,
  CircularProgress, Alert, Divider, List, ListItem, ListItemText,
  IconButton, Switch, FormControlLabel
} from '@mui/material';
import {
  PlayArrow as PlayArrowIcon,
  CheckCircle as CheckCircleIcon,
  Refresh as RefreshIcon,
  SoupKitchen as SoupKitchenIcon,
  AccessTime as AccessTimeIcon,
  Print as PrintIcon
} from '@mui/icons-material';
import api from '../services/api';
import { imprimirCupomCozinha } from '../utils/printReceipt';

const MAX_IMPRESSOS_CACHE = 200;

function Cozinha() {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(new Date());

  const [autoPrint, setAutoPrint] = useState(() => localStorage.getItem('cozinha_auto_print') === 'true');
  const impressosRef = useRef((() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('cozinha_pedidos_impressos') || '[]');
      return Array.isArray(parsed) ? parsed.slice(-MAX_IMPRESSOS_CACHE) : [];
    } catch {
      return [];
    }
  })());

  const handleToggleAutoPrint = () => {
    const value = !autoPrint;
    setAutoPrint(value);
    localStorage.setItem('cozinha_auto_print', String(value));
  };

  const fetchPedidos = useCallback(async () => {
    try {
      const response = await api.get('/api/pedidos');
      const lista = Array.isArray(response.data) ? response.data : [];
      const pedidosFiltrados = lista.filter((p) =>
        ['pendente', 'em_preparo', 'pronto'].includes(p.status)
      );
      setPedidos(pedidosFiltrados);
      setUltimaAtualizacao(new Date());
      setError('');
    } catch (err) {
      console.error('Erro ao buscar pedidos:', err);
      setError('Não foi possível carregar os pedidos da cozinha.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPedidos();
    const interval = setInterval(fetchPedidos, 15000);
    return () => clearInterval(interval);
  }, [fetchPedidos]);

  // Impressão automática fora de state updater (seguro sob React.StrictMode)
  useEffect(() => {
    if (!autoPrint || pedidos.length === 0) return;

    const pendentesNaoImpressos = pedidos.filter(
      (p) => p.status === 'pendente' && !impressosRef.current.includes(p.id)
    );

    if (pendentesNaoImpressos.length > 0) {
      pendentesNaoImpressos.forEach((pedido) => {
        impressosRef.current = [...impressosRef.current, pedido.id].slice(-MAX_IMPRESSOS_CACHE);
        try {
          imprimirCupomCozinha(pedido);
        } catch (err) {
          console.error('Erro ao imprimir automaticamente:', err);
        }
      });
      try {
        localStorage.setItem('cozinha_pedidos_impressos', JSON.stringify(impressosRef.current));
      } catch {
        // Ignora erro de quota
      }
    }
  }, [pedidos, autoPrint]);

  const handleStatusChange = async (pedidoId, novoStatus) => {
    try {
      await api.patch(`/api/pedidos/${pedidoId}/status`, { status: novoStatus });
      fetchPedidos();
    } catch (err) {
      console.error('Erro ao atualizar status:', err);
      setError('Erro ao atualizar status do pedido.');
    }
  };

  const getDiffMins = (dataString) => {
    const data = new Date(dataString);
    if (Number.isNaN(data.getTime())) return 0;
    return Math.max(0, Math.floor((Date.now() - data.getTime()) / 60000));
  };

  const calcularTempoEspera = (dataString) => {
    const diffMins = getDiffMins(dataString);
    if (diffMins < 60) return `${diffMins} min`;
    return `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;
  };

  const getTempoColor = (dataString) => {
    const diffMins = getDiffMins(dataString);
    if (diffMins < 10) return 'success';
    if (diffMins < 20) return 'warning';
    return 'error';
  };

  const pedidosPendentes = pedidos.filter((p) => p.status === 'pendente');
  const pedidosEmPreparo = pedidos.filter((p) => p.status === 'em_preparo');
  const pedidosProntos = pedidos.filter((p) => p.status === 'pronto');

  const renderPedidoCard = (pedido, acoes, accentColor) => (
    <Card
      key={pedido.id}
      sx={{
        mb: 2,
        bgcolor: '#27272A',
        color: '#FAFAF9',
        border: '1px solid rgba(255,255,255,0.08)',
        borderLeft: `5px solid ${accentColor}`,
        borderRadius: 3,
        boxShadow: '0 6px 18px rgba(0,0,0,0.35)'
      }}
    >
      <CardContent sx={{ pb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.8 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: '#FFF' }}>
            {pedido.mesa ? `Mesa ${pedido.mesa.numero}` : 'Delivery'}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <IconButton
              size="small"
              onClick={() => imprimirCupomCozinha(pedido)}
              title="Imprimir Cupom Cozinha (80mm)"
              sx={{ color: '#A1A1AA', '&:hover': { color: '#FFF', bgcolor: 'rgba(255,255,255,0.08)' } }}
            >
              <PrintIcon fontSize="small" />
            </IconButton>
            <Chip
              icon={<AccessTimeIcon />}
              label={calcularTempoEspera(pedido.created_at)}
              color={getTempoColor(pedido.created_at)}
              size="small"
              sx={{ fontWeight: 700 }}
            />
          </Box>
        </Box>

        <Typography variant="caption" sx={{ color: '#A1A1AA' }} display="block" gutterBottom>
          #{pedido.codigo} • Garçom: {pedido.garcom?.nome || 'N/A'}
        </Typography>

        <Divider sx={{ my: 1.2, borderColor: 'rgba(255,255,255,0.08)' }} />

        <List dense sx={{ py: 0 }}>
          {(pedido.itens || []).map((item, index) => (
            <ListItem key={item.id || index} sx={{ py: 0.5, px: 0, alignItems: 'flex-start' }}>
              <ListItemText
                primary={
                  <Typography variant="body2" sx={{ fontWeight: 700, color: '#F4F4F5' }}>
                    <Box component="span" sx={{ color: '#FB923C', mr: 0.8 }}>
                      {item.quantidade}x
                    </Box>
                    {item.produto?.nome || 'Produto'}
                  </Typography>
                }
                secondary={
                  <>
                    {Array.isArray(item.adicionais) && item.adicionais.length > 0 && (
                      <Typography variant="caption" sx={{ color: '#A1A1AA', display: 'block', pl: 2 }}>
                        + {item.adicionais.map((a) => a.nome).join(', ')}
                      </Typography>
                    )}
                    {item.observacoes && (
                      <Typography
                        variant="caption"
                        sx={{
                          color: '#FDE047',
                          display: 'inline-block',
                          mt: 0.4,
                          px: 0.8,
                          py: 0.2,
                          borderRadius: 1,
                          bgcolor: 'rgba(234, 179, 8, 0.16)',
                          fontWeight: 600
                        }}
                      >
                        OBS: {item.observacoes}
                      </Typography>
                    )}
                  </>
                }
              />
            </ListItem>
          ))}
        </List>

        {pedido.observacoes && (
          <Box sx={{ mt: 1.2, p: 1.2, bgcolor: 'rgba(245, 158, 11, 0.18)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, color: '#FDE68A' }}>
              OBS. GERAL: {pedido.observacoes}
            </Typography>
          </Box>
        )}

        <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>{acoes}</Box>
      </CardContent>
    </Card>
  );

  if (loading && pedidos.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ bgcolor: '#18181B', minHeight: 'calc(100vh - 68px)', py: 3, color: '#FAFAF9' }}>
      <Container maxWidth="xl">
        {/* Top Bar KDS */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
            mb: 3,
            p: 2,
            borderRadius: 3,
            bgcolor: '#27272A',
            border: '1px solid rgba(255,255,255,0.08)'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2.5,
                background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <SoupKitchenIcon sx={{ color: '#FFF' }} />
            </Box>
            <Box>
              <Typography variant="h5" sx={{ color: '#FFF', fontWeight: 800, lineHeight: 1.1 }}>
                Painel da Cozinha (KDS)
              </Typography>
              <Typography variant="caption" sx={{ color: '#A1A1AA' }}>
                Atualizado às {ultimaAtualizacao.toLocaleTimeString('pt-BR')} • Atualização automática 15s
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <FormControlLabel
              control={
                <Switch checked={autoPrint} onChange={handleToggleAutoPrint} color="primary" />
              }
              label={<Typography variant="body2" sx={{ color: '#E4E4E7' }}>Impressão Automática</Typography>}
            />
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshIcon />}
              onClick={fetchPedidos}
              sx={{ color: '#FFF', borderColor: 'rgba(255,255,255,0.2)' }}
            >
              Atualizar
            </Button>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2.5 }}>
            {error}
          </Alert>
        )}

        <Grid container spacing={2.5}>
          {/* PENDENTE */}
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2, bgcolor: '#202024', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 3.5, minHeight: '72vh' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#FBBF24' }}>
                  PENDENTES
                </Typography>
                <Chip label={pedidosPendentes.length} color="warning" size="small" />
              </Box>

              {pedidosPendentes.length === 0 ? (
                <Typography sx={{ color: '#71717A', textAlign: 'center', mt: 6 }}>
                  Nenhum pedido na fila
                </Typography>
              ) : (
                pedidosPendentes.map((pedido) =>
                  renderPedidoCard(
                    pedido,
                    <Button
                      fullWidth
                      variant="contained"
                      color="primary"
                      size="large"
                      startIcon={<PlayArrowIcon />}
                      onClick={() => handleStatusChange(pedido.id, 'em_preparo')}
                    >
                      Iniciar Preparo
                    </Button>,
                    '#F59E0B'
                  )
                )
              )}
            </Paper>
          </Grid>

          {/* EM PREPARO */}
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2, bgcolor: '#202024', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 3.5, minHeight: '72vh' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#38BDF8' }}>
                  EM PREPARO
                </Typography>
                <Chip label={pedidosEmPreparo.length} color="info" size="small" />
              </Box>

              {pedidosEmPreparo.length === 0 ? (
                <Typography sx={{ color: '#71717A', textAlign: 'center', mt: 6 }}>
                  Nenhum pedido na chapa
                </Typography>
              ) : (
                pedidosEmPreparo.map((pedido) =>
                  renderPedidoCard(
                    pedido,
                    <Button
                      fullWidth
                      variant="contained"
                      color="success"
                      size="large"
                      startIcon={<CheckCircleIcon />}
                      onClick={() => handleStatusChange(pedido.id, 'pronto')}
                    >
                      Marcar Pronto
                    </Button>,
                    '#0284C7'
                  )
                )
              )}
            </Paper>
          </Grid>

          {/* PRONTO */}
          <Grid item xs={12} md={4}>
            <Paper sx={{ p: 2, bgcolor: '#202024', border: '1px solid rgba(34, 197, 94, 0.35)', borderRadius: 3.5, minHeight: '72vh' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#4ADE80' }}>
                  PRONTOS
                </Typography>
                <Chip label={pedidosProntos.length} color="success" size="small" />
              </Box>

              {pedidosProntos.length === 0 ? (
                <Typography sx={{ color: '#71717A', textAlign: 'center', mt: 6 }}>
                  Nenhum pedido aguardando retirada
                </Typography>
              ) : (
                pedidosProntos.map((pedido) =>
                  renderPedidoCard(
                    pedido,
                    <Chip
                      label="Aguardando retirada do garçom"
                      color="success"
                      variant="outlined"
                      sx={{ width: '100%', fontWeight: 700 }}
                    />,
                    '#16A34A'
                  )
                )
              )}
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}

export default Cozinha;
