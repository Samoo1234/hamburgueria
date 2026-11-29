import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Button, Grid, Chip, Divider,
  List, ListItem, ListItemText, CircularProgress, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions,
  FormControl, InputLabel, Select, MenuItem, Snackbar,
  TextField, IconButton
} from '@mui/material';
import {
  RestaurantMenu as RestaurantMenuIcon,
  AccessTime as AccessTimeIcon,
  Person as PersonIcon,
  Add as AddIcon,
  ArrowBack as ArrowBackIcon,
  Payment as PaymentIcon,
  CheckCircle as CheckCircleIcon,
  Receipt as ReceiptIcon,
  Delete as DeleteIcon,
  Print as PrintIcon
} from '@mui/icons-material';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { imprimirCupomCozinha, imprimirContaMesa } from '../utils/printReceipt';

function DetalheMesa() {
  const [mesa, setMesa] = useState(null);
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);

  // Estados para fechamento de conta
  const [fecharContaDialogOpen, setFecharContaDialogOpen] = useState(false);
  const [formasPagamento, setFormasPagamento] = useState([]);
  const [formaPagamentoSelecionada, setFormaPagamentoSelecionada] = useState('');
  const [fechandoConta, setFechandoConta] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [pagamentosAdicionados, setPagamentosAdicionados] = useState([]);
  const [valorPagamentoAtual, setValorPagamentoAtual] = useState('');

  const { id } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const userRole = currentUser?.cargo || currentUser?.role;
  const isCaixaOrAdminOrGerente = ['caixa', 'admin', 'gerente'].includes(userRole);

  useEffect(() => {
    fetchMesaEPedidos();
    fetchFormasPagamento();

    // Atualizar a cada 30 segundos
    const interval = setInterval(fetchMesaEPedidos, 30000);

    return () => clearInterval(interval);
  }, [id]);

  const fetchFormasPagamento = async () => {
    try {
      const response = await api.get('/api/financeiro/formas-pagamento');
      setFormasPagamento(response.data);
    } catch (err) {
      console.error('Erro ao buscar formas de pagamento:', err);
    }
  };

  const fetchMesaEPedidos = async () => {
    try {
      setLoading(true);
      const mesaResponse = await api.get(`/api/mesas/${id}`);
      setMesa(mesaResponse.data);

      const pedidosResponse = await api.get(`/api/pedidos/mesa/${id}`);
      setPedidos(pedidosResponse.data);

      setError('');
    } catch (err) {
      console.error('Erro ao buscar detalhes da mesa:', err);
      setError('Não foi possível carregar os detalhes da mesa. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleLiberarMesa = () => {
    setDialogOpen(true);
  };

  const confirmarLiberacao = async () => {
    try {
      await api.patch(`/api/mesas/${id}/status`, {
        status: 'livre'
      });

      setDialogOpen(false);
      navigate('/mesas');
    } catch (err) {
      console.error('Erro ao liberar mesa:', err);
      setError('Não foi possível liberar a mesa. Tente novamente.');
      setDialogOpen(false);
    }
  };

  // Handlers de fechamento de conta
  const handleAbrirFecharConta = () => {
    setFecharContaDialogOpen(true);
    setPagamentosAdicionados([]);
    setValorPagamentoAtual('');
    setFormaPagamentoSelecionada('');
  };

  const valorTotalConta = calcularValorTotal();
  const valorPagoAcumulado = pagamentosAdicionados.reduce((soma, p) => soma + p.valor, 0);
  const valorRestanteAPagar = Math.max(0, valorTotalConta - valorPagoAcumulado);

  // Preencher valor automaticamente quando selecionar a forma de pagamento
  useEffect(() => {
    if (formaPagamentoSelecionada && !valorPagamentoAtual) {
      setValorPagamentoAtual(valorRestanteAPagar.toFixed(2));
    }
  }, [formaPagamentoSelecionada]);

  const handleAdicionarPagamentoParcial = () => {
    if (!formaPagamentoSelecionada) {
      setError('Selecione uma forma de pagamento');
      return;
    }
    const valor = parseFloat(valorPagamentoAtual);
    if (isNaN(valor) || valor <= 0) {
      setError('Informe um valor válido e maior que zero');
      return;
    }
    
    // Validar se o valor adicionado excede o restante
    if (valor > valorRestanteAPagar + 0.01) {
      setError(`O valor (R$ ${valor.toFixed(2)}) não pode ser maior que o valor restante a pagar (R$ ${valorRestanteAPagar.toFixed(2)})`);
      return;
    }

  const formaObj = formasPagamento.find((f) => f.id === formaPagamentoSelecionada);

  const novoPagamento = {
    id: Date.now(),
    forma_pagamento_id: formaPagamentoSelecionada,
    nomeFormaPagamento: formaObj?.nome || 'Forma de Pagamento',
    valor: valor
  };

    setPagamentosAdicionados([...pagamentosAdicionados, novoPagamento]);
    setFormaPagamentoSelecionada('');
    setValorPagamentoAtual('');
    setError('');
  };

  const handleRemoverPagamentoParcial = (idLocal) => {
    setPagamentosAdicionados(pagamentosAdicionados.filter(p => p.id !== idLocal));
    setError('');
  };

  const handleFecharConta = async () => {
    if (pagamentosAdicionados.length === 0) {
      setError('Adicione pelo menos uma forma de pagamento');
      return;
    }

    if (Math.abs(valorRestanteAPagar) > 0.02) {
      setError(`Ainda resta R$ ${valorRestanteAPagar.toFixed(2)} a alocar`);
      return;
    }

    try {
      setFechandoConta(true);
      const payload = {
        pagamentos: pagamentosAdicionados.map(p => ({
          forma_pagamento_id: p.forma_pagamento_id,
          valor: p.valor
        }))
      };

      const response = await api.post(`/api/pedidos/mesa/${id}/fechar-conta`, payload);

      // Imprimir o cupom da conta fechada automaticamente!
      try {
        imprimirContaMesa(mesa, pedidos, pagamentosAdicionados);
      } catch (printErr) {
        console.error('Erro ao imprimir cupom final:', printErr);
      }

      setFecharContaDialogOpen(false);
      const pagamentosResp = Array.isArray(response.data?.pagamentos) ? response.data.pagamentos : [];
      const formasTexto = pagamentosResp
        .map((p) => `${p.formaPagamento}: R$ ${(parseFloat(p.valor) || 0).toFixed(2)}`)
        .join(', ');
      const totalResp = parseFloat(response.data?.valorTotal) || valorTotalConta;
      setSnackbar({
        open: true,
        message: `Conta fechada! Total: R$ ${totalResp.toFixed(2)}${formasTexto ? ` [${formasTexto}]` : ''}`,
        severity: 'success'
      });

      setTimeout(() => {
        navigate('/mesas');
      }, 2000);
    } catch (err) {
      console.error('Erro ao fechar conta:', err);
      setError(err.response?.data?.mensagem || 'Erro ao fechar conta. Tente novamente.');
    } finally {
      setFechandoConta(false);
    }
  };

  const handleMarcarEntregue = async (pedidoId) => {
    try {
      await api.patch(`/api/pedidos/${pedidoId}/status`, {
        status: 'entregue'
      });
      fetchMesaEPedidos();
    } catch (err) {
      console.error('Erro ao marcar pedido como entregue:', err);
      setError('Erro ao atualizar status do pedido.');
    }
  };

  // Verificar se pode fechar conta
  // Mostra o botão se há pedidos não-cancelados (incluindo entregues que ainda não foram pagos)
  const podeFechaConta = () => {
    const pedidosNaoCancelados = pedidos.filter(p => p.status !== 'cancelado');
    return pedidosNaoCancelados.length > 0 && mesa?.status !== 'livre' && isCaixaOrAdminOrGerente;
  };

  const temPedidosPendentes = () => {
    return pedidos.some(p => ['pendente', 'em_preparo'].includes(p.status));
  };

  const getStatusColor = (status) => {
    const statusColors = {
      livre: 'success',
      ocupada: 'default',
      reservada: 'info',
      aguardando_atendimento: 'error',
      em_atendimento: 'primary'
    };
    return statusColors[status] || 'default';
  };

  const getStatusText = (status) => {
    const statusTexts = {
      livre: 'Livre',
      ocupada: 'Ocupada',
      reservada: 'Reservada',
      aguardando_atendimento: 'Aguardando Atendimento',
      em_atendimento: 'Em Atendimento'
    };
    return statusTexts[status] || status;
  };

  const getPedidoStatusColor = (status) => {
    const statusColors = {
      pendente: 'warning',
      em_preparo: 'info',
      pronto: 'success',
      entregue: 'default',
      cancelado: 'error'
    };
    return statusColors[status] || 'default';
  };

  const getPedidoStatusText = (status) => {
    const statusTexts = {
      pendente: 'Pendente',
      em_preparo: 'Em Preparo',
      pronto: 'Pronto',
      entregue: 'Entregue',
      cancelado: 'Cancelado'
    };
    return statusTexts[status] || status;
  };

  const formatarData = (dataString) => {
    const data = new Date(dataString);
    return data.toLocaleString('pt-BR');
  };

  const calcularTempoOcupacao = () => {
    if (!mesa || !mesa.tempo_ocupacao_inicio) return 'N/A';

    const inicio = new Date(mesa.tempo_ocupacao_inicio);
    const agora = new Date();

    const diffMs = agora - inicio;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;

    return `${diffHrs}h ${mins}min`;
  };

  function calcularValorTotal() {
    return pedidos
      .filter(p => p.status !== 'cancelado')
      .reduce((total, pedido) => total + parseFloat(pedido.valor_total), 0);
  }

  if (loading && !mesa) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!mesa) {
    return (
      <Box>
        <Alert severity="error">Mesa não encontrada</Alert>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/mesas')}
          sx={{ mt: 2 }}
        >
          Voltar para Mesas
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/mesas')}
          sx={{ mr: 2 }}
        >
          Voltar
        </Button>

        <Typography variant="h4">Mesa {mesa.numero}</Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">Informações da Mesa</Typography>
              <Chip
                label={getStatusText(mesa.status)}
                color={getStatusColor(mesa.status)}
              />
            </Box>

            <Divider sx={{ mb: 2 }} />

            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Capacidade
              </Typography>
              <Typography variant="body1">
                {mesa.capacidade} pessoas
              </Typography>
            </Box>

            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Garçom Responsável
              </Typography>
              <Typography variant="body1">
                {mesa.garcom ? mesa.garcom.nome : 'Nenhum'}
              </Typography>
            </Box>

            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Tempo de Ocupação
              </Typography>
              <Typography variant="body1">
                {calcularTempoOcupacao()}
              </Typography>
            </Box>

            <Box sx={{ mt: 3 }}>
              <Button
                variant="contained"
                fullWidth
                startIcon={<RestaurantMenuIcon />}
                onClick={() => navigate(`/mesas/${id}/pedido`)}
              >
                Novo Pedido
              </Button>

              {mesa.status !== 'livre' && isCaixaOrAdminOrGerente && (
                <Button
                  variant="outlined"
                  color="error"
                  fullWidth
                  sx={{ mt: 2 }}
                  onClick={handleLiberarMesa}
                >
                  Liberar Mesa
                </Button>
              )}

              {podeFechaConta() && (
                <>
                  <Button
                    variant="contained"
                    color="success"
                    fullWidth
                    sx={{ mt: 2 }}
                    startIcon={<ReceiptIcon />}
                    onClick={handleAbrirFecharConta}
                  >
                    Fechar Conta
                  </Button>
                  <Button
                    variant="outlined"
                    color="primary"
                    fullWidth
                    sx={{ mt: 2 }}
                    startIcon={<PrintIcon />}
                    onClick={() => imprimirContaMesa(mesa, pedidos)}
                  >
                    Imprimir Pré-Conta (80mm)
                  </Button>
                </>
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Pedidos da Mesa
            </Typography>

            <Divider sx={{ mb: 2 }} />

            {pedidos.length === 0 ? (
              <Typography variant="body1">
                Nenhum pedido registrado para esta mesa.
              </Typography>
            ) : (
              <>
                <List>
                  {pedidos.map((pedido) => (
                    <Paper
                      key={pedido.id}
                      variant="outlined"
                      sx={{ mb: 2, p: 2 }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="subtitle1">
                          Pedido {pedido.codigo}
                        </Typography>
                        <Chip
                          label={getPedidoStatusText(pedido.status)}
                          color={getPedidoStatusColor(pedido.status)}
                          size="small"
                        />
                      </Box>

                      <Typography variant="body2" color="text.secondary">
                        {formatarData(pedido.created_at)}
                      </Typography>

                      <Divider sx={{ my: 1 }} />

                      <List dense>
                        {pedido.itens.map((item) => (
                          <ListItem key={item.id}>
                            <ListItemText
                              primary={`${item.quantidade}x ${item.produto.nome}`}
                              secondary={`R$ ${(parseFloat(item.preco_unitario) * item.quantidade).toFixed(2)}`}
                            />
                          </ListItem>
                        ))}
                      </List>

                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                        <Typography variant="subtitle1">
                          Total
                        </Typography>
                        <Typography variant="subtitle1">
                          R$ {parseFloat(pedido.valor_total).toFixed(2)}
                        </Typography>
                      </Box>

                      <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                        <Button
                          variant="outlined"
                          size="small"
                          onClick={() => navigate(`/pedidos/${pedido.id}`)}
                        >
                          Ver Detalhes
                        </Button>
                        <Button
                          variant="outlined"
                          size="small"
                          color="primary"
                          startIcon={<PrintIcon />}
                          onClick={() => imprimirCupomCozinha(pedido)}
                        >
                          Cozinha
                        </Button>
                        {pedido.status === 'pronto' && (
                          <Button
                            variant="contained"
                            color="success"
                            size="small"
                            startIcon={<CheckCircleIcon />}
                            onClick={() => handleMarcarEntregue(pedido.id)}
                          >
                            Marcar Entregue
                          </Button>
                        )}
                      </Box>
                    </Paper>
                  ))}
                </List>

                <Divider sx={{ my: 2 }} />

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="h6">
                    Valor Total da Mesa
                  </Typography>
                  <Typography variant="h6" color="primary">
                    R$ {calcularValorTotal().toFixed(2)}
                  </Typography>
                </Box>
              </>
            )}
          </Paper>
        </Grid>
      </Grid>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      >
        <DialogTitle>Confirmar Liberação</DialogTitle>
        <DialogContent>
          <Typography>
            Tem certeza que deseja liberar a Mesa {mesa.numero}?
            {pedidos.some(p => ['pendente', 'em_preparo'].includes(p.status)) && (
              <Box sx={{ mt: 2, color: 'error.main' }}>
                Atenção: Existem pedidos pendentes ou em preparo para esta mesa.
              </Box>
            )}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button onClick={confirmarLiberacao} variant="contained" color="primary">
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog de Fechar Conta */}
      <Dialog
        open={fecharContaDialogOpen}
        onClose={() => setFecharContaDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ReceiptIcon color="primary" />
            Fechar Conta - Mesa {mesa?.numero}
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <Typography variant="h6" gutterBottom>
              Resumo da Conta
            </Typography>

            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid item xs={4}>
                <Paper variant="outlined" sx={{ p: 1.5, textAlign: 'center', bgcolor: 'grey.50' }}>
                  <Typography variant="caption" color="text.secondary">TOTAL</Typography>
                  <Typography variant="subtitle1" color="primary.main" fontWeight="bold">
                    R$ {valorTotalConta.toFixed(2)}
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={4}>
                <Paper variant="outlined" sx={{ p: 1.5, textAlign: 'center', bgcolor: 'success.50' }}>
                  <Typography variant="caption" color="success.dark">PAGO</Typography>
                  <Typography variant="subtitle1" color="success.main" fontWeight="bold">
                    R$ {valorPagoAcumulado.toFixed(2)}
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={4}>
                <Paper 
                  variant="outlined" 
                  sx={{ 
                    p: 1.5, 
                    textAlign: 'center', 
                    bgcolor: valorRestanteAPagar > 0.01 ? 'error.50' : 'grey.100',
                    borderColor: valorRestanteAPagar > 0.01 ? 'error.light' : 'grey.300'
                  }}
                >
                  <Typography variant="caption" color={valorRestanteAPagar > 0.01 ? 'error.dark' : 'text.secondary'}>RESTANTE</Typography>
                  <Typography variant="subtitle1" color={valorRestanteAPagar > 0.01 ? 'error.main' : 'text.primary'} fontWeight="bold">
                    R$ {valorRestanteAPagar.toFixed(2)}
                  </Typography>
                </Paper>
              </Grid>
            </Grid>

            {temPedidosPendentes() && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                Atenção: Existem pedidos pendentes ou em preparo. Recomendamos aguardar a finalização.
              </Alert>
            )}

            {valorRestanteAPagar > 0.01 && (
              <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: '#fbfbfb' }}>
                <Typography variant="subtitle2" gutterBottom>Adicionar Pagamento</Typography>
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={6}>
                    <FormControl fullWidth size="small">
                      <InputLabel id="forma-pagamento-label">Forma</InputLabel>
                      <Select
                        labelId="forma-pagamento-label"
                        value={formaPagamentoSelecionada}
                        label="Forma"
                        onChange={(e) => setFormaPagamentoSelecionada(e.target.value)}
                      >
                        {formasPagamento.map((forma) => (
                          <MenuItem key={forma.id} value={forma.id}>
                            {forma.nome}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={4}>
                    <TextField
                      label="Valor"
                      type="number"
                      size="small"
                      value={valorPagamentoAtual}
                      onChange={(e) => setValorPagamentoAtual(e.target.value)}
                      inputProps={{ step: "0.01", min: "0" }}
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={2}>
                    <Button
                      variant="contained"
                      color="primary"
                      onClick={handleAdicionarPagamentoParcial}
                      fullWidth
                      sx={{ minWidth: 0, height: '40px' }}
                    >
                      ADD
                    </Button>
                  </Grid>
                </Grid>
              </Paper>
            )}

            {pagamentosAdicionados.length > 0 && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" gutterBottom>Pagamentos Efetuados</Typography>
                <List dense sx={{ border: '1px solid #e0e0e0', borderRadius: 1, p: 0 }}>
                  {pagamentosAdicionados.map((p) => (
                    <ListItem
                      key={p.id}
                      secondaryAction={
                        <IconButton 
                          edge="end" 
                          aria-label="delete" 
                          color="error" 
                          onClick={() => handleRemoverPagamentoParcial(p.id)}
                          size="small"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      }
                      sx={{ borderBottom: '1px solid #f0f0f0', '&:last-child': { borderBottom: 'none' } }}
                    >
                      <ListItemText
                        primary={p.nomeFormaPagamento}
                        secondary={`R$ ${p.valor.toFixed(2)}`}
                      />
                    </ListItem>
                  ))}
                </List>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setFecharContaDialogOpen(false)} disabled={fechandoConta}>
            Cancelar
          </Button>
          <Button
            onClick={handleFecharConta}
            variant="contained"
            color="success"
            disabled={fechandoConta || valorRestanteAPagar > 0.01 || pagamentosAdicionados.length === 0}
            startIcon={fechandoConta ? <CircularProgress size={20} /> : <CheckCircleIcon />}
          >
            {fechandoConta ? 'Processando...' : 'Confirmar Pagamento'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar para feedback */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default DetalheMesa;
