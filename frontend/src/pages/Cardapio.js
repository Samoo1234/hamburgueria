import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Button, Grid, Chip, Divider,
  CircularProgress, Alert, Tabs, Tab, Card, CardContent,
  CardMedia, Dialog, DialogContent, DialogActions,
  TextField, InputAdornment, Container
} from '@mui/material';
import {
  Search as SearchIcon,
  RestaurantMenu as RestaurantMenuIcon,
  ArrowBack as ArrowBackIcon,
  Info as InfoIcon,
  LocalFireDepartment as FireIcon
} from '@mui/icons-material';
import api from '../services/api';

function Cardapio() {
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [busca, setBusca] = useState('');
  const [failedImages, setFailedImages] = useState({});

  const [detalheDialogOpen, setDetalheDialogOpen] = useState(false);
  const [produtoSelecionado, setProdutoSelecionado] = useState(null);

  const navigate = useNavigate();

  useEffect(() => {
    fetchProdutos();
  }, []);

  const fetchProdutos = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/produtos', { params: { disponivel: true } });
      const lista = Array.isArray(response.data) ? response.data : [];
      const produtosDisponiveis = lista.filter((p) => p.disponivel !== false);
      setProdutos(produtosDisponiveis);
      setCategorias([...new Set(produtosDisponiveis.map((p) => p.categoria).filter(Boolean))]);
    } catch (err) {
      console.error('Erro ao buscar cardápio:', err);
      setError('Não foi possível carregar o cardápio. Tente novamente.');
    } finally {
      setLoading(false);
    }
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

  const handleVoltar = () => {
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '70vh' }}>
        <CircularProgress size={48} />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      {/* Hero Banner Gourmet */}
      <Paper
        sx={{
          p: { xs: 3, md: 4 },
          mb: 3.5,
          borderRadius: 4,
          color: '#FFF',
          background: 'linear-gradient(135deg, #1C1917 0%, #292524 60%, #7C2D12 100%)',
          border: 'none',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Chip
              icon={<FireIcon sx={{ color: '#FDBA74 !important' }} />}
              label="Cardápio Artesanal"
              size="small"
              sx={{ bgcolor: 'rgba(249, 115, 22, 0.22)', color: '#FDBA74', mb: 1.5 }}
            />
            <Typography variant="h3" sx={{ fontWeight: 800, color: '#FFF', fontSize: { xs: '1.8rem', md: '2.4rem' } }}>
              Brasa Gourmet
            </Typography>
            <Typography variant="body1" sx={{ color: '#D6D3D1', mt: 0.5, maxWidth: 520 }}>
              Blends selecionados na brasa, pão brioche selado na manteiga e ingredientes frescos preparados na hora.
            </Typography>
          </Box>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={handleVoltar}
            variant="outlined"
            sx={{ color: '#FFF', borderColor: 'rgba(255,255,255,0.28)' }}
          >
            Voltar
          </Button>
        </Box>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Barra de Busca */}
      <Paper sx={{ p: 1.5, mb: 3, borderRadius: 3 }}>
        <TextField
          fullWidth
          variant="outlined"
          size="small"
          placeholder="Procure por nome do burger ou ingredientes (ex: bacon, cheddar, brioche...)"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon color="action" />
              </InputAdornment>
            )
          }}
        />
      </Paper>

      {/* Tabs de Categoria */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3.5 }}>
        <Tabs
          value={tabValue}
          onChange={(e, v) => setTabValue(v)}
          variant="scrollable"
          scrollButtons="auto"
          textColor="primary"
          indicatorColor="primary"
        >
          <Tab label="Todos os Itens" />
          {categorias.map((categoria) => (
            <Tab key={categoria} label={getCategoriaLabel(categoria)} />
          ))}
        </Tabs>
      </Box>

      {/* Grid de Cards dos Produtos */}
      <Grid container spacing={3}>
        {produtos
          .filter((produto) => {
            const atendeCategoria = tabValue === 0 || produto.categoria === categorias[tabValue - 1];
            const termo = busca.toLowerCase();
            const atendeBusca =
              termo === '' ||
              (produto.nome || '').toLowerCase().includes(termo) ||
              (produto.descricao || '').toLowerCase().includes(termo) ||
              (Array.isArray(produto.ingredientes) &&
                produto.ingredientes.some((ing) => String(ing).toLowerCase().includes(termo)));
            return atendeCategoria && atendeBusca;
          })
          .map((produto) => {
            const preco = parseFloat(produto.preco) || 0;
            const showImg = produto.imagem && !failedImages[produto.id];
            return (
              <Grid item xs={12} sm={6} md={4} key={produto.id}>
                <Card
                  sx={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    position: 'relative',
                    '&:hover': { transform: 'translateY(-5px)', borderColor: 'primary.light' }
                  }}
                  onClick={() => handleAbrirDetalhes(produto)}
                >
                  {produto.destaque && (
                    <Chip
                      label="Destaque da Casa"
                      color="primary"
                      size="small"
                      sx={{
                        position: 'absolute',
                        top: 12,
                        right: 12,
                        zIndex: 1,
                        fontWeight: 700,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.25)'
                      }}
                    />
                  )}

                  {showImg ? (
                    <Box sx={{ overflow: 'hidden', height: 210, bgcolor: '#F5F0E8' }}>
                      <CardMedia
                        component="img"
                        height="210"
                        image={produto.imagem}
                        alt={produto.nome}
                        onError={() => setFailedImages((prev) => ({ ...prev, [produto.id]: true }))}
                        sx={{
                          objectFit: 'cover',
                          transition: 'transform 0.45s ease',
                          '&:hover': { transform: 'scale(1.06)' }
                        }}
                      />
                    </Box>
                  ) : (
                    <Box
                      sx={{
                        height: 210,
                        background: 'linear-gradient(135deg, #F5F0E8 0%, #FED7AA 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <RestaurantMenuIcon sx={{ fontSize: 54, color: '#EA580C', opacity: 0.6 }} />
                    </Box>
                  )}

                  <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', p: 2.8 }}>
                    <Typography variant="h6" fontWeight={800} gutterBottom>
                      {produto.nome}
                    </Typography>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        mb: 2,
                        minHeight: 40,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical'
                      }}
                    >
                      {produto.descricao || 'Preparo artesanal da casa.'}
                    </Typography>

                    {Array.isArray(produto.ingredientes) && produto.ingredientes.length > 0 && (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6, mb: 2.5 }}>
                        {produto.ingredientes.slice(0, 3).map((ing, idx) => (
                          <Chip key={idx} label={ing} size="small" variant="outlined" sx={{ fontSize: '0.7rem', height: 22 }} />
                        ))}
                        {produto.ingredientes.length > 3 && (
                          <Chip label={`+${produto.ingredientes.length - 3}`} size="small" variant="outlined" sx={{ fontSize: '0.7rem', height: 22 }} />
                        )}
                      </Box>
                    )}

                    <Box sx={{ mt: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="h5" color="primary" fontWeight={800} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        R$ {preco.toFixed(2)}
                      </Typography>
                      <Button size="small" startIcon={<InfoIcon />} variant="outlined">
                        Detalhes
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
      </Grid>

      {/* Dialog de Detalhes do Produto */}
      <Dialog open={detalheDialogOpen} onClose={() => setDetalheDialogOpen(false)} maxWidth="xs" fullWidth>
        {produtoSelecionado && (
          <>
            {produtoSelecionado.imagem && !failedImages[produtoSelecionado.id] ? (
              <CardMedia
                component="img"
                height="240"
                image={produtoSelecionado.imagem}
                alt={produtoSelecionado.nome}
                sx={{ objectFit: 'cover' }}
              />
            ) : (
              <Box
                sx={{
                  height: 220,
                  background: 'linear-gradient(135deg, #F5F0E8 0%, #FED7AA 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <RestaurantMenuIcon sx={{ fontSize: 64, color: '#EA580C', opacity: 0.6 }} />
              </Box>
            )}

            <DialogContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5, gap: 1 }}>
                <Typography variant="h5" fontWeight={800}>
                  {produtoSelecionado.nome}
                </Typography>
                {produtoSelecionado.destaque && <Chip label="Destaque" color="primary" size="small" />}
              </Box>

              <Typography variant="body2" color="text.secondary" paragraph>
                {produtoSelecionado.descricao}
              </Typography>

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                Ingredientes
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.8, mb: 3 }}>
                {Array.isArray(produtoSelecionado.ingredientes) && produtoSelecionado.ingredientes.length > 0 ? (
                  produtoSelecionado.ingredientes.map((ing, idx) => (
                    <Chip key={idx} label={ing} size="small" variant="outlined" />
                  ))
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Receita tradicional da casa.
                  </Typography>
                )}
              </Box>

              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  bgcolor: '#FFF7ED',
                  border: '1px solid #FED7AA',
                  p: 2,
                  borderRadius: 3
                }}
              >
                <Typography variant="subtitle2" fontWeight={700} color="primary.dark">
                  Valor Unitário
                </Typography>
                <Typography variant="h5" fontWeight={800} color="primary.main" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  R$ {(parseFloat(produtoSelecionado.preco) || 0).toFixed(2)}
                </Typography>
              </Box>
            </DialogContent>
            <DialogActions sx={{ p: 3, pt: 0 }}>
              <Button onClick={() => setDetalheDialogOpen(false)} variant="contained" fullWidth size="large">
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
