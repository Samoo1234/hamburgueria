import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, TextField, Button, Paper,
  Alert, CircularProgress, InputAdornment, IconButton
} from '@mui/material';
import {
  LocalFireDepartment as FireIcon,
  Email as EmailIcon,
  Lock as LockIcon,
  Visibility,
  VisibilityOff
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();

    if (!email.trim() || !senha) {
      setError('Por favor, preencha email e senha.');
      return;
    }

    try {
      setError('');
      setLoading(true);
      await login(email.trim(), senha);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Email ou senha inválidos.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
        background:
          'radial-gradient(circle at 20% 20%, rgba(234, 88, 12, 0.25) 0%, transparent 45%), radial-gradient(circle at 80% 80%, rgba(249, 115, 22, 0.2) 0%, transparent 45%), linear-gradient(145deg, #1C1917 0%, #292524 55%, #0C0A09 100%)'
      }}
    >
      <Paper
        sx={{
          p: { xs: 3.5, sm: 5 },
          width: '100%',
          maxWidth: 440,
          borderRadius: 4,
          bgcolor: 'rgba(255, 255, 255, 0.98)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.45)',
          border: '1px solid rgba(255, 255, 255, 0.15)'
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 3.5 }}>
          <Box
            sx={{
              width: 60,
              height: 60,
              borderRadius: 3.5,
              background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mb: 2,
              boxShadow: '0 10px 26px rgba(234, 88, 12, 0.42)'
            }}
          >
            <FireIcon sx={{ color: '#FFF', fontSize: 34 }} />
          </Box>
          <Typography component="h1" variant="h4" fontWeight={800} color="secondary.main" gutterBottom>
            Brasa Gourmet
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center">
            Acesse o painel de gestão, salão, cozinha e financeiro
          </Typography>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2.5 }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} noValidate>
          <TextField
            margin="normal"
            required
            fullWidth
            id="email"
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <EmailIcon fontSize="small" color="action" />
                </InputAdornment>
              )
            }}
          />

          <TextField
            margin="normal"
            required
            fullWidth
            name="senha"
            label="Senha"
            type={showPassword ? 'text' : 'password'}
            id="senha"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            disabled={loading}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <LockIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={() => setShowPassword((prev) => !prev)}
                    edge="end"
                    aria-label="mostrar senha"
                  >
                    {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                  </IconButton>
                </InputAdornment>
              )
            }}
          />

          <Button
            type="submit"
            fullWidth
            variant="contained"
            size="large"
            sx={{ mt: 3, py: 1.4, fontSize: '1rem' }}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : 'Entrar no Sistema'}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}

export default Login;
