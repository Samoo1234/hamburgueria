import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container, Box, Typography, Paper, Button, Grid, TextField, Divider,
  List, ListItem, ListItemText, IconButton, CircularProgress,
  Alert, Tabs, Tab, Card, CardContent, CardMedia, CardActions,
  Dialog, DialogTitle, DialogContent, DialogActions, InputAdornment, Chip
} from '@mui/material';
import {
  Add as AddIcon,
  Remove as RemoveIcon,
  Delete as DeleteIcon,
  ArrowBack as ArrowBackIcon,
  Save as SaveIcon,
  Search as SearchIcon,
  RestaurantMenu as RestaurantMenuIcon
} from '@mui/icons-material';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

function NovoPedido() {
  const [mesa, setMesa] = useState(null);
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [itensPedido, setItensPedido] = useState([]);
  const [observacoes, setObservacoes] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState(null);
  const [itemObservacoes, setItemObservacoes] = useState('');
  const [itemQuantidade, setItemQuantidade] = useState(1);
  const [busca, setBusca] = useState('');
  const [saving, setSaving] = useState(false);
  
  const { id } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  
  useEffect(() => {
    fetchMesaEProdutos();
  }, [id]);
  
  const fetchMesaEProdutos = async () => {
    try {
      setLoading(true);
      
      // Buscar mesa
      const mesaResponse = await api.get(`/api/mesas/${id}`);
      setMesa(mesaResponse.data);
      
      // Buscar produtos
      const produtosResponse = await api.get('/api/produtos');
      const produtosDisponiveis = produtosResponse.data.filter(p => p.disponivel);
      setProdutos(produtosDisponiveis);
      
      // Extrair categorias únicas
      const categoriasUnicas = [...new Set(produtosDisponiveis.map(p => p.categoria))];
      setCategorias(categoriasUnicas);
      
      setError('');
    } catch (err) {
      console.error('Erro ao buscar dados:', err);
      setError('Não foi possível carregar os dados. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };
  
  const handleAddItem = (produto) => {
    setCurrentItem(produto);
    setItemQuantidade(1);
    setItemObservacoes('');
    setDialogOpen(true);
  };
  
  const handleConfirmAddItem = () => {
    const precoUnit = parseFloat(currentItem?.preco) || 0;
    const novoItem = {
      id: `${Date.now()}-${Math.random()}`,
      produto: currentItem,
      produto_id: currentItem.id,
      quantidade: itemQuantidade,
      preco_unitario: precoUnit,
      observacoes: itemObservacoes,
      subtotal: precoUnit * itemQuantidade
    };

    setItensPedido([...itensPedido, novoItem]);
    setDialogOpen(false);
  };
  
  const handleRemoveItem = (itemId) => {
    setItensPedido(itensPedido.filter(item => item.id !== itemId));
  };
  
  const handleUpdateQuantidade = (itemId, delta) => {
    setItensPedido(itensPedido.map(item => {
      if (item.id === itemId) {
        const novaQuantidade = Math.max(1, item.quantidade + delta);
        return {
          ...item,
          quantidade: novaQuantidade,
          subtotal: item.preco_unitario * novaQuantidade
        };
      }
      return item;
    }));
  };
  
  const handleSalvarPedido = async () => {
    if (saving) return;
    if (itensPedido.length === 0) {
      setError('Adicione pelo menos um item ao pedido');
      return;
    }

    try {
      setSaving(true);
      setError('');
      const pedidoData = {
        tipo: 'presencial',
        mesa: id,
        itens: itensPedido.map((item) => ({
          produto: item.produto_id,
          quantidade: item.quantidade,
          observacoes: item.observacoes,
          adicionais: []
        })),
        observacoes
      };

      await api.post('/api/pedidos', pedidoData);

      if (mesa && (mesa.status === 'livre' || mesa.status === 'reservada')) {
        try {
          await api.patch(`/api/mesas/${id}/status`, {
            status: 'ocupada',
            garcomId: currentUser?.id
          });
        } catch (mesaErr) {
          console.warn('Pedido salvo, mas falha ao atualizar status da mesa:', mesaErr);
        }
      }

      navigate(`/mesas/${id}`);
    } catch (err) {
      console.error('Erro ao salvar pedido:', err);
      setError(err.response?.data?.mensagem || 'Não foi possível salvar o pedido. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };
  
  const calcularTotal = () => {
    return itensPedido.reduce((total, item) => total + item.subtotal, 0);
  };
  
  const getCategoriaLabel = (categoria) => {
    const categorias = {
      hamburger: 'Hambúrgueres',
      acompanhamento: 'Acompanhamentos',
      bebida: 'Bebidas',
      sobremesa: 'Sobremesas',
      combo: 'Combos'
    };
    return categorias[categoria] || categoria;
  };
  
  if (loading && !mesa) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }
  
  if (!mesa) {
    return (
      <Box>
        <Alert severity="error">Mesa não encontrada</Alert>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/mesas')}
          sx={{ mt: 2 }}
        >
          Voltar para Mesas
        </Button>
      </Box>
    );
  }
  
  return (
    <Container maxWidth="xl" sx={{ py: 3.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate(`/mesas/${id}`)}
          sx={{ mr: 2 }}
        >
          Voltar
        </Button>
        
        <Typography variant="h4">Novo Pedido - Mesa {mesa.numero}</Typography>
      </Box>
      
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      
      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 2, mb: 3 }}>
            <Tabs
              value={tabValue}
              onChange={handleTabChange}
              variant="scrollable"
              scrollButtons="auto"
              sx={{ mb: 2 }}
            >
              <Tab label="Todos" />
              {categorias.map((categoria, index) => (
                <Tab key={categoria} label={getCategoriaLabel(categoria)} />
              ))}
            </Tabs>
            
            <Box sx={{ mb: 3 }}>
              <TextField
                fullWidth
                variant="outlined"
                placeholder="Buscar produtos por nome ou ingrediente..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                size="small"
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                }}
              />
            </Box>
            
            <Grid container spacing={2}>
              {produtos
                .filter(produto => {
                  const atendeCategoria = tabValue === 0 || produto.categoria === categorias[tabValue - 1];
                  const termo = busca.toLowerCase();
                  const atendeBusca = termo === '' || 
                    (produto.nome || '').toLowerCase().includes(termo) || 
                    (produto.descricao || '').toLowerCase().includes(termo) ||
                    (Array.isArray(produto.ingredientes) && produto.ingredientes.some((ing) => String(ing).toLowerCase().includes(termo)));
                  return atendeCategoria && atendeBusca;
                })
                .map((produto) => (
                  <Grid item xs={12} sm={6} md={4} key={produto.id}>
                    <Card 
                      sx={{ 
                        height: '100%', 
                        display: 'flex', 
                        flexDirection: 'column',
                        transition: 'transform 0.3s, box-shadow 0.3s',
                        '&:hover': {
                          transform: 'translateY(-4px)',
                          boxShadow: 4
                        },
                        position: 'relative'
                      }}
                    >
                      {produto.destaque && (
                        <Chip
                          label="Destaque"
                          color="warning"
                          size="small"
                          sx={{
                            position: 'absolute',
                            top: 10,
                            right: 10,
                            zIndex: 1,
                            fontWeight: 'bold',
                            boxShadow: 1
                          }}
                        />
                      )}
                      
                      {produto.imagem ? (
                        <Box sx={{ overflow: 'hidden', height: 140 }}>
                          <CardMedia
                            component="img"
                            height="140"
                            image={produto.imagem}
                            alt={produto.nome}
                            sx={{
                              transition: 'transform 0.5s',
                              '&:hover': {
                                transform: 'scale(1.1)'
                              }
                            }}
                          />
                        </Box>
                      ) : (
                        <Box sx={{ height: 140, bgcolor: 'grey.200', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <RestaurantMenuIcon sx={{ fontSize: 40, color: 'grey.400' }} />
                        </Box>
                      )}
                      
                      <CardContent sx={{ flexGrow: 1 }}>
                        <Typography variant="h6" component="div" gutterBottom sx={{ fontWeight: 'bold' }}>
                          {produto.nome}
                        </Typography>
                        
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, height: '40px', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                          {produto.descricao}
                        </Typography>
                        
                        {produto.ingredientes && produto.ingredientes.length > 0 && (
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 2 }}>
                            {produto.ingredientes.slice(0, 3).map((ing, idx) => (
                              <Chip key={idx} label={ing} size="small" variant="outlined" sx={{ fontSize: '10px', height: '20px' }} />
                            ))}
                            {produto.ingredientes.length > 3 && (
                              <Chip label={`+${produto.ingredientes.length - 3}`} size="small" variant="outlined" sx={{ fontSize: '10px', height: '20px' }} />
                            )}
                          </Box>
                        )}
                        
                        <Typography variant="h6" color="primary" sx={{ fontWeight: 'bold' }}>
                          R$ {parseFloat(produto.preco).toFixed(2)}
                        </Typography>
                      </CardContent>
                      
                      <CardActions sx={{ p: 2, pt: 0 }}>
                        <Button
                          fullWidth
                          variant="contained"
                          startIcon={<AddIcon />}
                          onClick={() => handleAddItem(produto)}
                        >
                          Adicionar
                        </Button>
                      </CardActions>
                    </Card>
                  </Grid>
                ))}
            </Grid>
          </Paper>
        </Grid>
        
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Itens do Pedido
            </Typography>
            
            <Divider sx={{ mb: 2 }} />
            
            {itensPedido.length === 0 ? (
              <Typography variant="body1" sx={{ mb: 2 }}>
                Nenhum item adicionado ao pedido.
              </Typography>
            ) : (
              <List>
                {itensPedido.map((item) => (
                  <Paper
                    key={item.id}
                    variant="outlined"
                    sx={{ mb: 2, p: 1 }}
                  >
                    <ListItem
                      secondaryAction={
                        <IconButton
                          edge="end"
                          color="error"
                          onClick={() => handleRemoveItem(item.id)}
                        >
                          <DeleteIcon />
                        </IconButton>
                      }
                    >
                      <ListItemText
                        primary={item.produto.nome}
                        secondary={`R$ ${parseFloat(item.preco_unitario).toFixed(2)}`}
                      />
                    </ListItem>
                    
                    <Box sx={{ display: 'flex', alignItems: 'center', ml: 2, mb: 1 }}>
                      <IconButton
                        size="small"
                        onClick={() => handleUpdateQuantidade(item.id, -1)}
                      >
                        <RemoveIcon fontSize="small" />
                      </IconButton>
                      
                      <Typography sx={{ mx: 1 }}>
                        {item.quantidade}
                      </Typography>
                      
                      <IconButton
                        size="small"
                        onClick={() => handleUpdateQuantidade(item.id, 1)}
                      >
                        <AddIcon fontSize="small" />
                      </IconButton>
                      
                      <Typography sx={{ ml: 2 }}>
                        R$ {item.subtotal.toFixed(2)}
                      </Typography>
                    </Box>
                    
                    {item.observacoes && (
                      <Typography variant="body2" color="text.secondary" sx={{ ml: 2, mb: 1 }}>
                        Obs: {item.observacoes}
                      </Typography>
                    )}
                  </Paper>
                ))}
              </List>
            )}
            
            <Divider sx={{ my: 2 }} />
            
            <TextField
              label="Observações do Pedido"
              multiline
              rows={3}
              fullWidth
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              sx={{ mb: 2 }}
            />
            
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <Typography variant="h6">
                Total
              </Typography>
              <Typography variant="h6" color="primary">
                R$ {calcularTotal().toFixed(2)}
              </Typography>
            </Box>
            
            <Button
              variant="contained"
              fullWidth
              size="large"
              startIcon={<SaveIcon />}
              onClick={handleSalvarPedido}
              disabled={itensPedido.length === 0 || saving}
            >
              {saving ? 'Salvando...' : 'Salvar Pedido'}
            </Button>
          </Paper>
        </Grid>
      </Grid>
      
      {/* Diálogo para adicionar item */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)}>
        <DialogTitle>Adicionar Item</DialogTitle>
        <DialogContent>
          {currentItem && (
            <>
              <Typography variant="h6">{currentItem.nome}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {currentItem.descricao}
              </Typography>
              
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <Typography sx={{ mr: 2 }}>Quantidade:</Typography>
                <IconButton
                  size="small"
                  onClick={() => setItemQuantidade(Math.max(1, itemQuantidade - 1))}
                >
                  <RemoveIcon />
                </IconButton>
                
                <TextField
                  value={itemQuantidade}
                  onChange={(e) => {
                    const value = parseInt(e.target.value);
                    if (!isNaN(value) && value > 0) {
                      setItemQuantidade(value);
                    }
                  }}
                  inputProps={{ min: 1, style: { textAlign: 'center' } }}
                  sx={{ width: 60, mx: 1 }}
                />
                
                <IconButton
                  size="small"
                  onClick={() => setItemQuantidade(itemQuantidade + 1)}
                >
                  <AddIcon />
                </IconButton>
              </Box>
              
              <TextField
                label="Observações"
                multiline
                rows={3}
                fullWidth
                value={itemObservacoes}
                onChange={(e) => setItemObservacoes(e.target.value)}
                sx={{ mb: 2 }}
              />
              
              <Typography variant="h6" color="primary" sx={{ mt: 2 }}>
                Total: R$ {((parseFloat(currentItem.preco) || 0) * itemQuantidade).toFixed(2)}
              </Typography>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button onClick={handleConfirmAddItem} variant="contained" color="primary">
            Adicionar
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default NovoPedido;
