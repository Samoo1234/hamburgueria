import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { Box, Typography, Button, Paper } from '@mui/material';
import App from './App';
import { AuthProvider } from './contexts/AuthContext';
import theme from './theme/theme';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Erro inesperado na interface:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3, bgcolor: '#FAF7F2' }}>
          <Paper sx={{ p: 4, maxWidth: 420, textAlign: 'center', borderRadius: 4 }}>
            <Typography variant="h5" gutterBottom>Algo deu errado</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Ocorreu um erro inesperado ao exibir esta tela. Clique abaixo para recarregar o sistema.
            </Typography>
            <Button variant="contained" onClick={() => window.location.reload()}>
              Recarregar Sistema
            </Button>
          </Paper>
        </Box>
      );
    }
    return this.props.children;
  }
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <AuthProvider>
            <App />
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
