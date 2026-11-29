import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Grid, Card, CardContent, Typography, Box, Chip,
  Button, CircularProgress, Alert, Dialog, DialogTitle,
  DialogContent, DialogContentText, DialogActions, TextField
} from '@mui/material';
import {
  RestaurantMenu as RestaurantMenuIcon,
  Person as PersonIcon,
  Add as AddIcon,
  TableBar as TableBarIcon
} from '@mui/icons-material';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

function Mesas() {
  const [mesas, setMesas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedMesa, setSelectedMesa] = useState(null);

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [novaMesa, setNovaMesa] = useState({ numero: '', capacidade: 4 });
  const [creating, setCreating] = useState(false);

  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const userRole = currentUser?.cargo || currentUser?.role;
  const isAdminOrGerente = userRole === 'admin' || userRole === 'gerente';

  const fetchMesas = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setLoading(true);
      const response = await api.get('/api/mesas');
      setMesas(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      console.error('Erro ao buscar mesas:', err);
      setError('Não foi possível carregar as mesas. Tente novamente.');
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMesas(true);
    const interval = setInterval(() => fetchMesas(false), 30000);
    return () => clearInterval(interval);
  }, [fetchMesas]);

  const handleMesaClick = (mesa) => navigate(`/mesas/${mesa.id}`);

  const handleAtenderMesa = (mesa, event) => {
    event.stopPropagation();
    setSelectedMesa(mesa);
    setDialogOpen(true);
  };

  const confirmarAtendimento = async () => {
    try {
      await api.patch(`/api/mesas/${selectedMesa.id}/status`, {
        status: 'em_atendimento',
        garcomId: currentUser?.id
      });
      setDialogOpen(false);
      navigate(`/mesas/${selectedMesa.id}`);
    } catch (err) {
      console.error('Erro ao atender mesa:', err);
      setError('Não foi possível atender a mesa. Tente novamente.');
      setDialogOpen(false);
    }
  };

  const criarMesa = async () => {
    const num = parseInt(novaMesa.numero, 10);
    const cap = parseInt(novaMesa.capacidade, 10);
    if (!Number.isInteger(num) || num <= 0) {
      setError('Informe um número de mesa válido (maior que zero).');
      return;
    }
    if (!Number.isInteger(cap) || cap <= 0) {
      setError('Informe uma capacidade válida (maior que zero).');
      return;
    }

    try {
      setCreating(true);
      await api.post('/api/mesas', { numero: num, capacidade: cap, status: 'livre' });
      setCreateDialogOpen(false);
      setNovaMesa({ numero: '', capacidade: 4 });
      setError('');
      fetchMesas(false);
    } catch (err) {
      setError(err.response?.data?.mensagem || 'Não foi possível criar a mesa.');
    } finally {
      setCreating(false);
    }
  };

  const getStatusColor = (status) => ({
    livre: 'success',
    ocupada: 'warning',
    reservada: 'info',
    aguardando_atendimento: 'error',
    em_atendimento: 'primary'
  }[status] || 'default');

  const getStatusBorder = (status) => ({
    livre: '#16A34A',
    ocupada: '#D97706',
    reservada: '#0284C7',
    aguardando_atendimento: '#DC2626',
    em_atendimento: '#EA580C'
  }[status] || '#A8A29E');

  const getStatusText = (status) => ({
    livre: 'Livre',
    ocupada: 'Ocupada',
    reservada: 'Reservada',
    aguardando_atendimento: 'Aguardando Atendimento',
    em_atendimento: 'Em Atendimento'
  }[status] || status);

  const isMinhasMesas = (mesa) => Boolean(mesa.garcom && currentUser?.id && mesa.garcom.id === currentUser.id);

  const mesasAgrupadas = {
    minhasMesas: mesas.filter(isMinhasMesas),
    aguardandoAtendimento: mesas.filter((m) => m.status === 'aguardando_atendimento' && !isMinhasMesas(m)),
    outras: mesas.filter((m) => m.status !== 'aguardando_atendimento' && !isMinhasMesas(m))
  };

  if (loading && mesas.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 3.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3.5, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <TableBarIcon color="primary" sx={{ fontSize: 32 }} />
          <Box>
            <Typography variant="h4" sx={{ lineHeight: 1.1 }}>Salão & Mesas</Typography>
            <Typography variant="body2" color="text.secondary">
              {mesas.filter((m) => m.status === 'livre').length} livres • {mesas.filter((m) => m.status !== 'livre').length} em uso
            </Typography>
          </Box>
        </Box>
        {isAdminOrGerente && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateDialogOpen(true)}>
            Nova Mesa
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {mesasAgrupadas.minhasMesas.length > 0 && (
        <Box sx={{ mb: 4 }}>
          <Typography variant="h6" gutterBottom sx={{ mb: 2 }}>
            Minhas Mesas ({mesasAgrupadas.minhasMesas.length})
          </Typography>
          <Grid container spacing={2.5}>
            {mesasAgrupadas.minhasMesas.map((mesa) => (
              <Grid item xs={12} sm={6} md={4} lg={3} key={mesa.id}>
                <Card
                  onClick={() => handleMesaClick(mesa)}
                  sx={{
                    cursor: 'pointer',
                    borderLeft: `5px solid ${getStatusBorder(mesa.status)}`,
                    '&:hover': { transform: 'translateY(-4px)' }
                  }}
                >
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                      <Typography variant="h6" fontWeight={800}>Mesa {mesa.numero}</Typography>
                      <Chip label={getStatusText(mesa.status)} color={getStatusColor(mesa.status)} size="small" />
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary', mb: 2 }}>
                      <PersonIcon fontSize="small" sx={{ mr: 0.8 }} />
                      <Typography variant="body2">Capacidade: {mesa.capacidade} pessoas</Typography>
                    </Box>

                    <Button
                      fullWidth
                      variant="contained"
                      size="small"
                      startIcon={<RestaurantMenuIcon />}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/mesas/${mesa.id}/pedido`);
                      }}
                    >
                      Fazer Pedido
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      {mesasAgrupadas.aguardandoAtendimento.length > 0 && (
        <Box sx={{ mb: 4 }}>
          <Typography variant="h6" gutterBottom sx={{ mb: 2, color: 'error.main' }}>
            Aguardando Atendimento ({mesasAgrupadas.aguardandoAtendimento.length})
          </Typography>
          <Grid container spacing={2.5}>
            {mesasAgrupadas.aguardandoAtendimento.map((mesa) => (
              <Grid item xs={12} sm={6} md={4} lg={3} key={mesa.id}>
                <Card
                  onClick={() => handleMesaClick(mesa)}
                  sx={{
                    cursor: 'pointer',
                    borderLeft: '5px solid #DC2626',
                    bgcolor: '#FEF2F2',
                    '&:hover': { transform: 'translateY(-4px)' }
                  }}
                >
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                      <Typography variant="h6" fontWeight={800}>Mesa {mesa.numero}</Typography>
                      <Chip label={getStatusText(mesa.status)} color="error" size="small" />
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary', mb: 2 }}>
                      <PersonIcon fontSize="small" sx={{ mr: 0.8 }} />
                      <Typography variant="body2">Capacidade: {mesa.capacidade} pessoas</Typography>
                    </Box>

                    <Button
                      fullWidth
                      variant="contained"
                      color="primary"
                      size="small"
                      onClick={(e) => handleAtenderMesa(mesa, e)}
                    >
                      Atender Mesa
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      <Box>
        <Typography variant="h6" gutterBottom sx={{ mb: 2 }}>
          Todas as Mesas ({mesasAgrupadas.outras.length})
        </Typography>
        <Grid container spacing={2.5}>
          {mesasAgrupadas.outras.map((mesa) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={mesa.id}>
              <Card
                onClick={() => handleMesaClick(mesa)}
                sx={{
                  cursor: 'pointer',
                  borderLeft: `5px solid ${getStatusBorder(mesa.status)}`,
                  '&:hover': { transform: 'translateY(-4px)' }
                }}
              >
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.2 }}>
                    <Typography variant="h6" fontWeight={800}>Mesa {mesa.numero}</Typography>
                    <Chip label={getStatusText(mesa.status)} color={getStatusColor(mesa.status)} size="small" />
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary', mb: 0.8 }}>
                    <PersonIcon fontSize="small" sx={{ mr: 0.8 }} />
                    <Typography variant="body2">Capacidade: {mesa.capacidade} pessoas</Typography>
                  </Box>

                  {mesa.garcom && (
                    <Typography variant="caption" color="text.secondary">
                      Garçom: {mesa.garcom.nome}
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)}>
        <DialogTitle>Confirmar Atendimento</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Deseja atender a Mesa {selectedMesa?.numero}? Você será responsável por esta mesa.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button onClick={confirmarAtendimento} variant="contained">Confirmar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Criar Nova Mesa</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Número da Mesa"
            type="number"
            inputProps={{ min: 1 }}
            fullWidth
            value={novaMesa.numero}
            onChange={(e) => setNovaMesa({ ...novaMesa, numero: e.target.value })}
            sx={{ mb: 2, mt: 1 }}
          />
          <TextField
            margin="dense"
            label="Capacidade (pessoas)"
            type="number"
            inputProps={{ min: 1 }}
            fullWidth
            value={novaMesa.capacidade}
            onChange={(e) => setNovaMesa({ ...novaMesa, capacidade: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Cancelar</Button>
          <Button onClick={criarMesa} variant="contained" disabled={creating}>
            {creating ? <CircularProgress size={22} /> : 'Criar Mesa'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default Mesas;
