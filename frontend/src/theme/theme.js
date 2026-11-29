import { createTheme, alpha } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#EA580C', // Brasa Âmbar
      light: '#FB923C',
      dark: '#C2410C',
      contrastText: '#FFFFFF'
    },
    secondary: {
      main: '#1C1917', // Carvão Grafite
      light: '#44403C',
      dark: '#0C0A09',
      contrastText: '#FAFAF9'
    },
    success: {
      main: '#16A34A',
      light: '#4ADE80',
      dark: '#15803D'
    },
    warning: {
      main: '#D97706',
      light: '#FBBF24',
      dark: '#B45309'
    },
    error: {
      main: '#DC2626',
      light: '#F87171',
      dark: '#B91C1C'
    },
    info: {
      main: '#0284C7',
      light: '#38BDF8',
      dark: '#0369A1'
    },
    background: {
      default: '#FAF7F2', // Creme quente artesanal
      paper: '#FFFFFF'
    },
    text: {
      primary: '#1C1917',
      secondary: '#57534E'
    },
    divider: '#E7E5E4'
  },
  shape: {
    borderRadius: 12
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 800, letterSpacing: '-0.03em' },
    h2: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 800, letterSpacing: '-0.025em' },
    h3: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 800, letterSpacing: '-0.02em' },
    h4: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 800, letterSpacing: '-0.02em' },
    h5: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 700, letterSpacing: '-0.015em' },
    h6: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 700, letterSpacing: '-0.01em' },
    subtitle1: { fontWeight: 600 },
    button: {
      fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
      fontWeight: 600,
      textTransform: 'none',
      letterSpacing: '0.01em'
    }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#FAF7F2',
          color: '#1C1917',
          fontFeatureSettings: '"cv02", "cv03", "cv04", "cv11"'
        }
      }
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundImage: 'none'
        }
      }
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0
      },
      styleOverrides: {
        root: {
          border: '1px solid #E7E5E4',
          boxShadow: '0 1px 3px rgba(28, 25, 23, 0.04), 0 1px 2px rgba(28, 25, 23, 0.02)'
        }
      }
    },
    MuiCard: {
      defaultProps: {
        elevation: 0
      },
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: '1px solid #E7E5E4',
          boxShadow: '0 2px 8px rgba(28, 25, 23, 0.04)',
          transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
          '&:hover': {
            boxShadow: '0 10px 24px rgba(28, 25, 23, 0.08)'
          }
        }
      }
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true
      },
      styleOverrides: {
        root: {
          borderRadius: 10,
          padding: '8px 18px',
          transition: 'all 0.18s ease'
        },
        containedPrimary: {
          background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
          '&:hover': {
            background: 'linear-gradient(135deg, #EA580C 0%, #C2410C 100%)',
            transform: 'translateY(-1px)',
            boxShadow: `0 6px 16px ${alpha('#EA580C', 0.32)}`
          }
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          borderRadius: 8
        }
      }
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-head': {
            backgroundColor: '#F5F0E8',
            color: '#44403C',
            fontWeight: 700,
            fontSize: '0.78rem',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            borderBottom: '1px solid #E7E5E4'
          }
        }
      }
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&:hover': {
            backgroundColor: '#FDFBF7'
          }
        }
      }
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 18,
          boxShadow: '0 24px 48px rgba(28, 25, 23, 0.18)'
        }
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: '#FFFFFF',
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#EA580C',
            borderWidth: 2
          }
        }
      }
    },
    MuiTab: {
      styleOverrides: {
        root: {
          fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
          fontWeight: 600,
          textTransform: 'none',
          minHeight: 44
        }
      }
    }
  }
});

export default theme;
