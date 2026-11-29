import React from 'react';
import { Link as RouterLink, useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar, Toolbar, Typography, Button, Box, IconButton,
  Menu, MenuItem, Divider, Avatar, Chip, Tooltip
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Restaurant as RestaurantIcon,
  Receipt as ReceiptIcon,
  TableBar as TableBarIcon,
  Assessment as AssessmentIcon,
  Person as PersonIcon,
  Menu as MenuIcon,
  ExitToApp as ExitToAppIcon,
  AccountBalance as AccountBalanceIcon,
  SoupKitchen as SoupKitchenIcon,
  MenuBook as MenuBookIcon,
  LocalFireDepartment as FireIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

const ROLE_LABELS = {
  admin: 'Admin',
  gerente: 'Gerente',
  garcom: 'Garçom',
  cozinheiro: 'Cozinha',
  caixa: 'Caixa'
};

function Header() {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [anchorEl, setAnchorEl] = React.useState(null);

  const handleMenuOpen = (event) => setAnchorEl(event.currentTarget);
  const handleMenuClose = () => setAnchorEl(null);

  const handleLogout = () => {
    handleMenuClose();
    logout();
    navigate('/login', { replace: true });
  };

  const userRole = currentUser?.cargo || currentUser?.role || '';
  const isAdmin = userRole === 'admin';
  const isGerente = userRole === 'gerente';
  const isCozinheiro = userRole === 'cozinheiro';
  const isCaixa = userRole === 'caixa';
  const isAdminOrGerente = isAdmin || isGerente;
  const canAccessFinanceiro = isAdminOrGerente || isCaixa;
  const canAccessCozinha = isAdminOrGerente || isCozinheiro;

  const navItems = [
    { label: 'Dashboard', to: '/', icon: <DashboardIcon fontSize="small" />, show: true },
    { label: 'Mesas', to: '/mesas', icon: <TableBarIcon fontSize="small" />, show: true },
    { label: 'Pedidos', to: '/pedidos', icon: <ReceiptIcon fontSize="small" />, show: true },
    { label: 'Cozinha', to: '/cozinha', icon: <SoupKitchenIcon fontSize="small" />, show: canAccessCozinha },
    { label: 'Produtos', to: '/produtos', icon: <RestaurantIcon fontSize="small" />, show: true },
    { label: 'Cardápio', to: '/cardapio', icon: <MenuBookIcon fontSize="small" />, show: true },
    { label: 'Financeiro', to: '/financeiro', icon: <AccountBalanceIcon fontSize="small" />, show: canAccessFinanceiro },
    { label: 'Relatórios', to: '/relatorios', icon: <AssessmentIcon fontSize="small" />, show: isAdminOrGerente },
    { label: 'Usuários', to: '/usuarios', icon: <PersonIcon fontSize="small" />, show: isAdminOrGerente }
  ].filter((item) => item.show);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: '#1C1917',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        backdropFilter: 'blur(12px)'
      }}
    >
      <Toolbar sx={{ minHeight: 68, px: { xs: 1.5, md: 3 }, gap: 1 }}>
        <IconButton
          edge="start"
          color="inherit"
          aria-label="menu"
          sx={{ display: { xs: 'flex', lg: 'none' } }}
          onClick={handleMenuOpen}
        >
          <MenuIcon />
        </IconButton>

        {/* Marca */}
        <Box
          component={RouterLink}
          to="/"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.2,
            textDecoration: 'none',
            color: '#FAFAF9',
            mr: { xs: 'auto', lg: 3 }
          }}
        >
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2.5,
              background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 14px rgba(234, 88, 12, 0.45)'
            }}
          >
            <FireIcon sx={{ color: '#FFF', fontSize: 22 }} />
          </Box>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em', color: '#FFF' }}>
              Brasa Gourmet
            </Typography>
            <Typography variant="caption" sx={{ color: '#A8A29E', fontSize: '0.68rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Gestão & Salão
            </Typography>
          </Box>
        </Box>

        {/* Navegação Desktop */}
        <Box sx={{ display: { xs: 'none', lg: 'flex' }, alignItems: 'center', gap: 0.5, flexGrow: 1 }}>
          {navItems.map((item) => {
            const active = isActive(item.to);
            return (
              <Button
                key={item.to}
                component={RouterLink}
                to={item.to}
                startIcon={item.icon}
                size="small"
                sx={{
                  px: 1.5,
                  py: 0.9,
                  borderRadius: 2.2,
                  color: active ? '#FFF' : '#D6D3D1',
                  bgcolor: active ? 'rgba(234, 88, 12, 0.22)' : 'transparent',
                  border: active ? '1px solid rgba(249, 115, 22, 0.45)' : '1px solid transparent',
                  '&:hover': {
                    bgcolor: active ? 'rgba(234, 88, 12, 0.30)' : 'rgba(255, 255, 255, 0.08)',
                    color: '#FFF'
                  }
                }}
              >
                {item.label}
              </Button>
            );
          })}
        </Box>

        {/* Perfil e Logout */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
          <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 1 }}>
            <Avatar
              sx={{
                width: 32,
                height: 32,
                bgcolor: 'primary.main',
                fontSize: '0.85rem',
                fontWeight: 700
              }}
            >
              {(currentUser?.nome || 'U').charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ lineHeight: 1.15 }}>
              <Typography variant="body2" sx={{ color: '#FAFAF9', fontWeight: 600, fontSize: '0.82rem' }}>
                {currentUser?.nome || 'Usuário'}
              </Typography>
              <Chip
                label={ROLE_LABELS[userRole] || userRole}
                size="small"
                sx={{
                  height: 18,
                  fontSize: '0.65rem',
                  bgcolor: 'rgba(249, 115, 22, 0.2)',
                  color: '#FDBA74',
                  fontWeight: 700
                }}
              />
            </Box>
          </Box>

          <Tooltip title="Sair do sistema">
            <IconButton
              onClick={handleLogout}
              size="small"
              sx={{
                color: '#D6D3D1',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 2,
                '&:hover': { bgcolor: 'rgba(220, 38, 38, 0.2)', color: '#FCA5A5', borderColor: 'rgba(220,38,38,0.4)' }
              }}
            >
              <ExitToAppIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Menu Mobile */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          PaperProps={{ sx: { minWidth: 220, mt: 1 } }}
        >
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="subtitle2" fontWeight={700}>{currentUser?.nome || 'Usuário'}</Typography>
            <Typography variant="caption" color="text.secondary">{ROLE_LABELS[userRole] || userRole}</Typography>
          </Box>
          <Divider />
          {navItems.map((item) => (
            <MenuItem
              key={item.to}
              selected={isActive(item.to)}
              onClick={() => {
                navigate(item.to);
                handleMenuClose();
              }}
              sx={{ gap: 1.5, py: 1.1 }}
            >
              {item.icon}
              {item.label}
            </MenuItem>
          ))}
          <Divider />
          <MenuItem onClick={handleLogout} sx={{ gap: 1.5, color: 'error.main' }}>
            <ExitToAppIcon fontSize="small" />
            Sair
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}

export default Header;
