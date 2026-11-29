import { createTheme, alpha } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#EA580C',
      light: '#FB923C',
      dark: '#C2410C',
      contrastText: '#FFFFFF'
    },
    secondary: {
      main: '#1C1917',
      light: '#44403C',
      dark: '#0C0A09',
      contrastText: '#FAFAF9'
    },
    success: { main: '#16A34A' },
    warning: { main: '#D97706' },
    error: { main: '#DC2626' },
    info: { main: '#0284C7' },
    background: {
      default: '#FAF7F2',
      paper: '#FFFFFF'
    },
    text: {
      primary: '#1C1917',
      secondary: '#57534E'
    },
    divider: '#E7E5E4'
  },
  shape: {
    borderRadius: 14
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h4: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 800, letterSpacing: '-0.02em' },
    h5: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 800, letterSpacing: '-0.015em' },
    h6: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 700 },
    button: {
      fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
      fontWeight: 700,
      textTransform: 'none'
    }
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          minHeight: 42,
          borderRadius: 12
        },
        containedPrimary: {
          background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
          '&:hover': {
            background: 'linear-gradient(135deg, #EA580C 0%, #C2410C 100%)',
            boxShadow: `0 6px 16px ${alpha('#EA580C', 0.3)}`
          }
        }
      }
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: '1px solid #E7E5E4',
          boxShadow: '0 2px 8px rgba(28, 25, 23, 0.05)'
        }
      }
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: '1px solid #E7E5E4'
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 700, borderRadius: 8 }
      }
    }
  }
});

export default theme;
