import React, { useState, useEffect } from 'react';
import {
  Container, Box, Typography, Paper, Button, TextField,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, CircularProgress, Alert, Dialog, DialogTitle,
  DialogContent, DialogActions, FormControl, InputLabel, Select, MenuItem,
  Switch, FormControlLabel, Chip
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Refresh as RefreshIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  People as PeopleIcon
} from '@mui/icons-material';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [currentUsuario, setCurrentUsuario] = useState(null);
  const [formData, setFormData] = useState({
    nome: '',
    email: '',
    senha: '',
    role: 'garcom',
    ativo: true
  });

  const { currentUser } = useAuth();
  const myRole = currentUser?.cargo || currentUser?.role;
  const isAdmin = myRole === 'admin';
  const canManage = ['admin', 'gerente'].includes(myRole);

  useEffect(() => {
    fetchUsuarios();
  }, []);

  const fetchUsuarios = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/usuarios');
      setUsuarios(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.mensagem || 'Não foi possível carregar os usuários.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (usuario = null) => {
    setDialogError('');
    if (usuario) {
      setCurrentUsuario(usuario);
      setFormData({
        nome: usuario.nome || '',
        email: usuario.email || '',
        senha: '',
        role: usuario.role || usuario.cargo || 'garcom',
        ativo: usuario.ativo !== false
      });
    } else {
      setCurrentUsuario(null);
      setFormData({ nome: '', email: '', senha: '', role: 'garcom', ativo: true });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setCurrentUsuario(null);
    setDialogError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nome.trim() || !formData.email.trim() || (!currentUsuario && !formData.senha)) {
      setDialogError('Preencha nome, email e senha.');
      return;
    }
    if (formData.senha && formData.senha.length < 6) {
      setDialogError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    try {
      setSaving(true);
      setDialogError('');
      if (currentUsuario) {
        const payload = { ...formData };
        if (!payload.senha) delete payload.senha;
        await api.put(`/api/usuarios/${currentUsuario.id}`, payload);
      } else {
        await api.post('/api/usuarios', formData);
      }
      await fetchUsuarios();
      handleCloseDialog();
    } catch (err) {
      setDialogError(err.response?.data?.mensagem || 'Não foi possível salvar o usuário.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/api/usuarios/${currentUsuario.id}`);
      await fetchUsuarios();
      setDeleteDialogOpen(false);
      setCurrentUsuario(null);
      setError('');
    } catch (err) {
      setError(err.response?.data?.mensagem || 'Não foi possível desativar o usuário.');
      setDeleteDialogOpen(false);
    }
  };

  const handleToggleStatus = async (usuario) => {
    try {
      await api.patch(`/api/usuarios/${usuario.id}/status`, { ativo: !usuario.ativo });
      await fetchUsuarios();
      setError('');
    } catch (err) {
      setError(err.response?.data?.mensagem || 'Não foi possível alterar o status do usuário.');
    }
  };

  const getRoleLabel = (role) => ({
    admin: 'Administrador',
    gerente: 'Gerente',
    garcom: 'Garçom',
    cozinheiro: 'Cozinheiro',
    caixa: 'Caixa'
  }[role] || role);

  if (loading && !usuarios.length) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 3.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <PeopleIcon color="primary" sx={{ fontSize: 32 }} />
          <Box>
            <Typography variant="h4" sx={{ lineHeight: 1.1 }}>Equipe & Usuários</Typography>
            <Typography variant="body2" color="text.secondary">
              Gerencie acessos, funções e status dos colaboradores
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchUsuarios}>
            Atualizar
          </Button>
          {canManage && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenDialog()}>
              Novo Usuário
            </Button>
          )}
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <TableContainer component={Paper} sx={{ borderRadius: 3 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Nome</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Função</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Ações</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {usuarios.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 4 }}>Nenhum usuário encontrado</TableCell>
              </TableRow>
            ) : (
              usuarios.map((usuario) => {
                const roleEfetivo = usuario.role || usuario.cargo;
                const isSelf = currentUser?.id === usuario.id;
                const targetIsAdmin = roleEfetivo === 'admin';
                const canEditTarget = canManage && (!targetIsAdmin || isAdmin);

                return (
                  <TableRow key={usuario.id}>
                    <TableCell sx={{ fontWeight: 600 }}>{usuario.nome}</TableCell>
                    <TableCell>{usuario.email}</TableCell>
                    <TableCell>
                      <Chip label={getRoleLabel(roleEfetivo)} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        variant="outlined"
                        color={usuario.ativo ? 'success' : 'error'}
                        startIcon={usuario.ativo ? <CheckIcon /> : <CloseIcon />}
                        onClick={() => handleToggleStatus(usuario)}
                        disabled={!canEditTarget || isSelf}
                      >
                        {usuario.ativo ? 'Ativo' : 'Inativo'}
                      </Button>
                    </TableCell>
                    <TableCell align="right">
                      {canEditTarget && (
                        <>
                          <IconButton color="primary" size="small" onClick={() => handleOpenDialog(usuario)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                          {isAdmin && !isSelf && (
                            <IconButton
                              color="error"
                              size="small"
                              onClick={() => {
                                setCurrentUsuario(usuario);
                                setDeleteDialogOpen(true);
                              }}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          )}
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Dialog Criar/Editar */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handleSubmit}>
          <DialogTitle>{currentUsuario ? 'Editar Usuário' : 'Novo Usuário'}</DialogTitle>
          <DialogContent>
            {dialogError && (
              <Alert severity="error" sx={{ mb: 2, mt: 1 }}>
                {dialogError}
              </Alert>
            )}
            <TextField
              margin="normal"
              required
              fullWidth
              label="Nome"
              name="nome"
              value={formData.nome}
              onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
            <TextField
              margin="normal"
              fullWidth
              label={currentUsuario ? 'Nova Senha (deixe em branco para manter)' : 'Senha (mínimo 6 caracteres)'}
              name="senha"
              type="password"
              required={!currentUsuario}
              value={formData.senha}
              onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
            />
            <FormControl fullWidth margin="normal">
              <InputLabel>Função</InputLabel>
              <Select
                name="role"
                value={formData.role}
                label="Função"
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              >
                {isAdmin && <MenuItem value="admin">Administrador</MenuItem>}
                <MenuItem value="gerente">Gerente</MenuItem>
                <MenuItem value="garcom">Garçom</MenuItem>
                <MenuItem value="cozinheiro">Cozinheiro</MenuItem>
                <MenuItem value="caixa">Caixa</MenuItem>
              </Select>
            </FormControl>
            <FormControlLabel
              control={
                <Switch
                  checked={formData.ativo}
                  onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                  color="primary"
                  disabled={currentUsuario?.id === currentUser?.id}
                />
              }
              label="Usuário Ativo"
              sx={{ mt: 1 }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={handleCloseDialog} disabled={saving}>Cancelar</Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? <CircularProgress size={22} /> : 'Salvar'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Dialog Excluir/Desativar */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Confirmar Desativação</DialogTitle>
        <DialogContent>
          <Typography>
            Tem certeza que deseja desativar o usuário <strong>{currentUsuario?.nome}</strong>?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancelar</Button>
          <Button onClick={handleDelete} variant="contained" color="error">Desativar</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default Usuarios;
