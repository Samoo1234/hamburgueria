import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Grid, Card, CardContent, Typography, Box, Chip,
  Button, CircularProgress, Alert, Dialog, DialogTitle,
  DialogContent, DialogContentText, DialogActions
} from '@mui/material';
import {
  RestaurantMenu as RestaurantMenuIcon,
  Person as PersonIcon,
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

  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const fetchMesas = useCallback(async (isInitial = false) => {
    try {
      if (isInitial) setLoading(true);
      const response = await api.get('/api/mesas');
      setMesas(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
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
      setError(err.response?.data?.mensagem || 'Não foi possível atender a mesa.');
      setDialogOpen(false);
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
    aguardando_atendimento: 'Aguardando',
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
    <Container maxWidth="md" sx={{ py: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <TableBarIcon color="primary" />
          <Typography variant="h5">Salão de Mesas</Typography>
        </Box>
        <Chip
          size="small"
          label={`${mesas.filter((m) => m.status === 'livre').length} livres`}
          color="success"
          variant="outlined"
        />
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {mesasAgrupadas.minhasMesas.length > 0 && (
        <Box sx={{ mb: 3.5 }}>
          <Typography variant="subtitle1" fontWeight={800} gutterBottom>
            Minhas Mesas ({mesasAgrupadas.minhasMesas.length})
          </Typography>
          <Grid container spacing={2}>
            {mesasAgrupadas.minhasMesas.map((mesa) => (
              <Grid item xs={12} sm={6} key={mesa.id}>
                <Card
                  onClick={() => handleMesaClick(mesa)}
                  sx={{ cursor: 'pointer', borderLeft: `5px solid ${getStatusBorder(mesa.status)}` }}
                >
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="h6" fontWeight={800}>Mesa {mesa.numero}</Typography>
                      <Chip label={getStatusText(mesa.status)} color={getStatusColor(mesa.status)} size="small" />
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary', mb: 2 }}>
                      <PersonIcon fontSize="small" sx={{ mr: 0.6 }} />
                      <Typography variant="body2">{mesa.capacidade} lugares</Typography>
                    </Box>
                    <Button
                      fullWidth
                      variant="contained"
                      startIcon={<RestaurantMenuIcon />}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/mesas/${mesa.id}/novo-pedido`);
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
        <Box sx={{ mb: 3.5 }}>
          <Typography variant="subtitle1" fontWeight={800} color="error.main" gutterBottom>
            Aguardando Atendimento ({mesasAgrupadas.aguardandoAtendimento.length})
          </Typography>
          <Grid container spacing={2}>
            {mesasAgrupadas.aguardandoAtendimento.map((mesa) => (
              <Grid item xs={12} sm={6} key={mesa.id}>
                <Card
                  onClick={() => handleMesaClick(mesa)}
                  sx={{ cursor: 'pointer', borderLeft: '5px solid #DC2626', bgcolor: '#FEF2F2' }}
                >
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="h6" fontWeight={800}>Mesa {mesa.numero}</Typography>
                      <Chip label="Aguardando" color="error" size="small" />
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary', mb: 2 }}>
                      <PersonIcon fontSize="small" sx={{ mr: 0.6 }} />
                      <Typography variant="body2">{mesa.capacidade} lugares</Typography>
                    </Box>
                    <Button fullWidth variant="contained" color="error" onClick={(e) => handleAtenderMesa(mesa, e)}>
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
        <Typography variant="subtitle1" fontWeight={800} gutterBottom>
          Outras Mesas ({mesasAgrupadas.outras.length})
        </Typography>
        <Grid container spacing={2}>
          {mesasAgrupadas.outras.map((mesa) => (
            <Grid item xs={12} sm={6} key={mesa.id}>
              <Card
                onClick={() => handleMesaClick(mesa)}
                sx={{ cursor: 'pointer', borderLeft: `5px solid ${getStatusBorder(mesa.status)}` }}
              >
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="h6" fontWeight={800}>Mesa {mesa.numero}</Typography>
                    <Chip label={getStatusText(mesa.status)} color={getStatusColor(mesa.status)} size="small" />
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary', mb: 1 }}>
                    <PersonIcon fontSize="small" sx={{ mr: 0.6 }} />
                    <Typography variant="body2">{mesa.capacidade} lugares</Typography>
                  </Box>
                  {mesa.garcom && (
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                      Garçom: {mesa.garcom.nome}
                    </Typography>
                  )}
                  {mesa.status === 'livre' && (
                    <Button fullWidth variant="contained" sx={{ mt: 1 }} onClick={(e) => handleAtenderMesa(mesa, e)}>
                      Ocupar Mesa
                    </Button>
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
            Deseja atender a Mesa {selectedMesa?.numero}? Você ficará responsável por esta mesa.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button onClick={confirmarAtendimento} variant="contained">Confirmar</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default Mesas;
