import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Button, Grid, Chip, Divider,
  CircularProgress, Alert, Tabs, Tab, Card, CardContent,
  CardMedia, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, InputAdornment, Container
} from '@mui/material';
import {
  Search as SearchIcon,
  RestaurantMenu as RestaurantMenuIcon,
  ArrowBack as ArrowBackIcon,
  Info as InfoIcon
} from '@mui/icons-material';
import api from '../services/api';

function Cardapio() {
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [busca, setBusca] = useState('');
  
  // Estado para visualização de detalhes do produto
  const [detalheDialogOpen, setDetalheDialogOpen] = useState(false);
  const [produtoSelecionado, setProdutoSelecionado] = useState(null);

  const navigate = useNavigate();

  useEffect(() => {
    fetchProdutos();
  }, []);

  const fetchProdutos = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/produtos');
      const produtosDisponiveis = response.data.filter(p => p.disponivel);
      setProdutos(produtosDisponiveis);

      // Extrair categorias únicas
      const categoriasUnicas = [...new Set(produtosDisponiveis.map(p => p.categoria))];
      setCategorias(categoriasUnicas);
    } catch (err) {
      console.error('Erro ao buscar cardápio:', err);
      setError('Não foi possível carregar o cardápio. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const handleAbrirDetalhes = (produto) => {
    setProdutoSelecionado(produto);
    setDetalheDialogOpen(true);
  };

  const getCategoriaLabel = (categoria) => {
    const categoriasLabel = {
      hamburger: 'Hambúrgueres',
      acompanhamento: 'Acompanhamentos',
      bebida: 'Bebidas',
      sobremesa: 'Sobremesas',
      combo: 'Combos'
    };
    return categoriasLabel[categoria] || categoria;
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate(-1)}
            sx={{ mr: 2 }}
          >
            Voltar
          </Button>
          <Typography variant="h4" fontWeight="bold" color="text.primary">
            Cardápio Digital
          </Typography>
        </Box>
        <Typography variant="subtitle2" color="text.secondary">
          Hamburgueria Premium II
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Barra de Busca Premium */}
      <Paper elevation={0} variant="outlined" sx={{ p: 2, mb: 4, borderRadius: 2, bgcolor: 'background.paper' }}>
        <TextField
          fullWidth
          variant="outlined"
          placeholder="Procure por nome do item ou ingredientes (ex: bacon, queijo...)"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon color="action" />
              </InputAdornment>
            ),
          }}
        />
      </Paper>

      {/* Tabs de Categoria */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 4 }}>
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          textColor="primary"
          indicatorColor="primary"
        >
          <Tab label="Todos os Itens" sx={{ fontWeight: 'bold' }} />
          {categorias.map((categoria) => (
            <Tab key={categoria} label={getCategoriaLabel(categoria)} sx={{ fontWeight: 'bold' }} />
          ))}
        </Tabs>
      </Box>

      {/* Grid de Cards dos Produtos */}
      <Grid container spacing={3}>
        {produtos
          .filter(produto => {
            const atendeCategoria = tabValue === 0 || produto.categoria === categorias[tabValue - 1];
            const termo = busca.toLowerCase();
            const atendeBusca = termo === '' || 
              produto.nome.toLowerCase().includes(termo) || 
              produto.descricao.toLowerCase().includes(termo) ||
              (produto.ingredientes && produto.ingredientes.some(ing => ing.toLowerCase().includes(termo)));
            return atendeCategoria && atendeBusca;
          })
          .map((produto) => (
            <Grid item xs={12} sm={6} md={4} key={produto.id}>
              <Card
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: 3,
                  overflow: 'hidden',
                  cursor: 'pointer',
                  border: '1px solid',
                  borderColor: 'divider',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  position: 'relative',
                  '&:hover': {
                    transform: 'translateY(-6px)',
                    boxShadow: '0 12px 20px rgba(0,0,0,0.1)'
                  }
                }}
                onClick={() => handleAbrirDetalhes(produto)}
              >
                {produto.destaque && (
                  <Chip
                    label="Destaque"
                    color="warning"
                    size="small"
                    sx={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      zIndex: 1,
                      fontWeight: 'bold',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
                    }}
                  />
                )}

                {produto.imagem ? (
                  <Box sx={{ overflow: 'hidden', height: 200, bgcolor: 'grey.100' }}>
                    <CardMedia
                      component="img"
                      height="200"
                      image={produto.imagem}
                      alt={produto.nome}
                      sx={{
                        transition: 'transform 0.5s',
                        '&:hover': {
                          transform: 'scale(1.08)'
                        }
                      }}
                    />
                  </Box>
                ) : (
                  <Box sx={{ height: 200, bgcolor: 'grey.100', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <RestaurantMenuIcon sx={{ fontSize: 50, color: 'grey.300' }} />
                  </Box>
                )}

                <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', p: 3 }}>
                  <Typography variant="h6" fontWeight="bold" gutterBottom>
                    {produto.nome}
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      mb: 2,
                      height: 40,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical'
                    }}
                  >
                    {produto.descricao}
                  </Typography>

                  {/* Chips de Ingredientes */}
                  {produto.ingredientes && produto.ingredientes.length > 0 && (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 3 }}>
                      {produto.ingredientes.slice(0, 3).map((ing, idx) => (
                        <Chip key={idx} label={ing} size="small" variant="outlined" sx={{ fontSize: '10px' }} />
                      ))}
                      {produto.ingredientes.length > 3 && (
                        <Chip label={`+${produto.ingredientes.length - 3}`} size="small" variant="outlined" sx={{ fontSize: '10px' }} />
                      )}
                    </Box>
                  )}

                  <Box sx={{ mt: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h5" color="primary" fontWeight="bold">
                      R$ {parseFloat(produto.preco).toFixed(2)}
                    </Typography>
                    <Button
                      size="small"
                      startIcon={<InfoIcon />}
                      variant="outlined"
                      sx={{ borderRadius: 2 }}
                    >
                      Detalhes
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
      </Grid>

      {/* Dialog de Detalhes do Produto */}
      <Dialog
        open={detalheDialogOpen}
        onClose={() => setDetalheDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 4, overflow: 'hidden' }
        }}
      >
        {produtoSelecionado && (
          <>
            {produtoSelecionado.imagem ? (
              <CardMedia
                component="img"
                height="240"
                image={produtoSelecionado.imagem}
                alt={produtoSelecionado.nome}
              />
            ) : (
              <Box sx={{ height: 240, bgcolor: 'grey.100', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <RestaurantMenuIcon sx={{ fontSize: 60, color: 'grey.300' }} />
              </Box>
            )}
            
            <DialogContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Typography variant="h5" fontWeight="bold">
                  {produtoSelecionado.nome}
                </Typography>
                {produtoSelecionado.destaque && (
                  <Chip label="Destaque" color="warning" size="small" sx={{ fontWeight: 'bold' }} />
                )}
              </Box>

              <Typography variant="body1" color="text.secondary" paragraph>
                {produtoSelecionado.descricao}
              </Typography>

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                Ingredientes:
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 3 }}>
                {produtoSelecionado.ingredientes && produtoSelecionado.ingredientes.length > 0 ? (
                  produtoSelecionado.ingredientes.map((ing, idx) => (
                    <Chip key={idx} label={ing} color="default" variant="outlined" />
                  ))
                ) : (
                  <Typography variant="body2" color="text.secondary">Receita tradicional da casa.</Typography>
                )}
              </Box>

              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'primary.50', p: 2, borderRadius: 3 }}>
                <Typography variant="subtitle1" fontWeight="bold" color="primary.dark">
                  Valor Unitário
                </Typography>
                <Typography variant="h5" fontWeight="bold" color="primary.main">
                  R$ {parseFloat(produtoSelecionado.preco).toFixed(2)}
                </Typography>
              </Box>
            </DialogContent>
            <DialogActions sx={{ p: 3, pt: 0 }}>
              <Button 
                onClick={() => setDetalheDialogOpen(false)} 
                variant="contained" 
                fullWidth
                sx={{ py: 1.2, borderRadius: 3, fontWeight: 'bold' }}
              >
                Voltar ao Cardápio
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Container>
  );
}

export default Cardapio;
