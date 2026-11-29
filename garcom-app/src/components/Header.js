import React, { useState } from 'react';
import { Link as RouterLink, useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar, Toolbar, Typography, IconButton, Menu, MenuItem,
  Avatar, Box, Divider, ListItemIcon, Paper, BottomNavigation,
  BottomNavigationAction
} from '@mui/material';
import {
  Person as PersonIcon,
  Logout as LogoutIcon,
  TableBar as TableBarIcon,
  LocalFireDepartment as FireIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

function Header() {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [anchorEl, setAnchorEl] = useState(null);

  const handleMenuOpen = (event) => setAnchorEl(event.currentTarget);
  const handleMenuClose = () => setAnchorEl(null);

  const handleLogout = () => {
    logout();
    handleMenuClose();
    navigate('/login', { replace: true });
  };

  const handleProfile = () => {
    handleMenuClose();
    navigate('/perfil');
  };

  const navValue = location.pathname.startsWith('/perfil') ? '/perfil' : '/';

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{ bgcolor: '#1C1917', borderBottom: '1px solid rgba(255,255,255,0.08)' }}
      >
        <Toolbar sx={{ minHeight: 62 }}>
          <Box
            component={RouterLink}
            to="/"
            sx={{ display: 'flex', alignItems: 'center', gap: 1.2, textDecoration: 'none', color: '#FFF', flexGrow: 1 }}
          >
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 2,
                background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <FireIcon sx={{ color: '#FFF', fontSize: 20 }} />
            </Box>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.1, color: '#FFF' }}>
                Brasa Garçom
              </Typography>
              <Typography variant="caption" sx={{ color: '#A8A29E', fontSize: '0.68rem' }}>
                Atendimento de Salão
              </Typography>
            </Box>
          </Box>

          {currentUser && (
            <>
              <IconButton color="inherit" onClick={handleMenuOpen} sx={{ p: 0.5 }}>
                <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontWeight: 800, fontSize: '0.9rem' }}>
                  {(currentUser?.nome || 'G').charAt(0).toUpperCase()}
                </Avatar>
              </IconButton>

              <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
              >
                <MenuItem disabled>
                  <Typography variant="body2" fontWeight={700}>{currentUser?.nome || 'Garçom'}</Typography>
                </MenuItem>
                <Divider />
                <MenuItem onClick={handleProfile}>
                  <ListItemIcon><PersonIcon fontSize="small" /></ListItemIcon>
                  Meu Perfil
                </MenuItem>
                <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
                  <ListItemIcon><LogoutIcon fontSize="small" color="error" /></ListItemIcon>
                  Sair
                </MenuItem>
              </Menu>
            </>
          )}
        </Toolbar>
      </AppBar>

      {/* Bottom Navigation Mobile-First */}
      {currentUser && (
        <Paper
          sx={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 1100,
            borderTop: '1px solid #E7E5E4',
            borderRadius: 0
          }}
        >
          <BottomNavigation
            showLabels
            value={navValue}
            onChange={(e, newValue) => navigate(newValue)}
            sx={{ height: 64 }}
          >
            <BottomNavigationAction label="Mesas" value="/" icon={<TableBarIcon />} />
            <BottomNavigationAction label="Meu Perfil" value="/perfil" icon={<PersonIcon />} />
          </BottomNavigation>
        </Paper>
      )}
    </>
  );
}

export default Header;
