import React, { useState } from 'react';
import {
  Container, Box, Typography, Paper, Button, TextField, CircularProgress,
  Alert, Divider, Grid, Avatar
} from '@mui/material';
import {
  Person as PersonIcon,
  Save as SaveIcon
} from '@mui/icons-material';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

function Perfil() {
  const { currentUser, updateUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    nome: currentUser?.nome || '',
    email: currentUser?.email || '',
    senhaAtual: '',
    senha: '',
    confirmarSenha: ''
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.nome.trim() || !formData.email.trim()) {
      setError('Nome e email são obrigatórios.');
      return;
    }

    if (formData.senha) {
      if (formData.senha.length < 6) {
        setError('A nova senha deve ter pelo menos 6 caracteres.');
        return;
      }
      if (formData.senha !== formData.confirmarSenha) {
        setError('As senhas não coincidem.');
        return;
      }
      if (!formData.senhaAtual) {
        setError('Informe sua senha atual para alterar a senha.');
        return;
      }
    }

    try {
      setLoading(true);
      setError('');
      setSuccess('');

      await api.put(`/api/usuarios/${currentUser.id}`, {
        nome: formData.nome.trim(),
        email: formData.email.trim()
      });

      if (formData.senha) {
        await api.patch(`/api/usuarios/${currentUser.id}/senha`, {
          senhaAtual: formData.senhaAtual,
          novaSenha: formData.senha
        });
      }

      updateUser({
        nome: formData.nome.trim(),
        email: formData.email.trim()
      });

      setSuccess('Perfil atualizado com sucesso!');
      setFormData((prev) => ({
        ...prev,
        senhaAtual: '',
        senha: '',
        confirmarSenha: ''
      }));
    } catch (err) {
      setError(err.response?.data?.mensagem || 'Não foi possível atualizar o perfil.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: 3 }}>
      <Typography variant="h5" gutterBottom sx={{ mb: 2 }}>
        Meu Perfil
      </Typography>

      <Paper sx={{ p: 3, borderRadius: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
          <Avatar sx={{ width: 64, height: 64, bgcolor: 'primary.main', mr: 2, fontSize: '1.6rem', fontWeight: 800 }}>
            {(currentUser?.nome || 'G').charAt(0).toUpperCase() || <PersonIcon />}
          </Avatar>
          <Box>
            <Typography variant="h6">{currentUser?.nome}</Typography>
            <Typography variant="body2" color="text.secondary">
              {currentUser?.email}
            </Typography>
          </Box>
        </Box>

        <Divider sx={{ mb: 3 }} />

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

        <Box component="form" onSubmit={handleSubmit}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Nome"
                name="nome"
                value={formData.nome}
                onChange={handleInputChange}
                required
              />
            </Grid>

            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </Grid>

            <Grid item xs={12}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mt: 1 }}>
                Alterar Senha (opcional)
              </Typography>
            </Grid>

            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Senha Atual"
                name="senhaAtual"
                type="password"
                value={formData.senhaAtual}
                onChange={handleInputChange}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Nova Senha"
                name="senha"
                type="password"
                value={formData.senha}
                onChange={handleInputChange}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Confirmar Senha"
                name="confirmarSenha"
                type="password"
                value={formData.confirmarSenha}
                onChange={handleInputChange}
              />
            </Grid>

            <Grid item xs={12} sx={{ mt: 1 }}>
              <Button
                type="submit"
                variant="contained"
                startIcon={<SaveIcon />}
                disabled={loading}
                fullWidth
                size="large"
              >
                {loading ? <CircularProgress size={22} color="inherit" /> : 'Salvar Alterações'}
              </Button>
            </Grid>
          </Grid>
        </Box>
      </Paper>
    </Container>
  );
}

export default Perfil;
