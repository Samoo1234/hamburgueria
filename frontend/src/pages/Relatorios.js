import React, { useState, useEffect, useCallback } from 'react';
import {
  Container, Box, Typography, Paper, Grid, TextField,
  CircularProgress, Alert, Tabs, Tab,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow
} from '@mui/material';
import { Assessment as AssessmentIcon } from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import ptBR from 'date-fns/locale/pt-BR';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import api from '../services/api';

const CATEGORIA_LABELS = {
  hamburger: 'Hambúrgueres',
  acompanhamento: 'Acompanhamentos',
  bebida: 'Bebidas',
  sobremesa: 'Sobremesas',
  combo: 'Combos'
};

const COLORS = ['#EA580C', '#1C1917', '#D97706', '#16A34A', '#0284C7', '#7C3AED'];

function toLocalDateKey(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateKeyBR(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') return 'N/A';
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function Relatorios() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [dataFim, setDataFim] = useState(() => new Date());
  const [dados, setDados] = useState({
    vendasPorDia: [],
    vendasPorCategoria: [],
    produtosMaisVendidos: [],
    desempenhoGarcons: []
  });

  const fetchDados = useCallback(async () => {
    if (!dataInicio || !dataFim || Number.isNaN(dataInicio.getTime()) || Number.isNaN(dataFim.getTime())) {
      return;
    }

    try {
      setLoading(true);

      const inicio = new Date(dataInicio);
      inicio.setHours(0, 0, 0, 0);
      const fim = new Date(dataFim);
      fim.setHours(23, 59, 59, 999);

      const [pedidosResponse, produtosResponse, usuariosResponse] = await Promise.all([
        api.get('/api/pedidos'),
        api.get('/api/produtos'),
        api.get('/api/usuarios')
      ]);

      const pedidos = Array.isArray(pedidosResponse.data) ? pedidosResponse.data : [];
      const produtos = Array.isArray(produtosResponse.data) ? produtosResponse.data : [];
      const usuarios = Array.isArray(usuariosResponse.data) ? usuariosResponse.data : [];

      const produtoCategoriaById = {};
      produtos.forEach((p) => {
        produtoCategoriaById[p.id] = p.categoria;
      });

      const pedidosFiltrados = pedidos.filter((p) => {
        const dataPedido = new Date(p.created_at);
        if (Number.isNaN(dataPedido.getTime())) return false;
        return dataPedido >= inicio && dataPedido <= fim && p.status !== 'cancelado';
      });

      // 1. Vendas reais por dia
      const vendasPorDiaMap = {};
      pedidosFiltrados.forEach((p) => {
        const key = toLocalDateKey(p.created_at);
        if (!key) return;
        vendasPorDiaMap[key] = (vendasPorDiaMap[key] || 0) + (parseFloat(p.valor_total) || 0);
      });

      const vendasPorDia = Object.entries(vendasPorDiaMap)
        .map(([data, valor]) => ({ data, valor: Number(valor.toFixed(2)) }))
        .sort((a, b) => a.data.localeCompare(b.data));

      // 2. Vendas reais por categoria & 3. Produtos mais vendidos reais
      const vendasPorCategoriaMap = {};
      const produtosMap = {};

      pedidosFiltrados.forEach((pedido) => {
        (pedido.itens || []).forEach((item) => {
          const qtd = Number(item.quantidade) || 1;
          const unit = parseFloat(item.preco_unitario) || 0;
          const adds = Array.isArray(item.adicionais)
            ? item.adicionais.reduce((s, a) => s + (parseFloat(a.preco) || 0), 0)
            : 0;
          const totalItem = qtd * (unit + adds);

          const prodNome = item.produto?.nome || 'Produto';
          const rawCat = item.produto?.categoria || produtoCategoriaById[item.produto_id] || 'outros';
          const catLabel = CATEGORIA_LABELS[rawCat] || 'Outros';

          vendasPorCategoriaMap[catLabel] = (vendasPorCategoriaMap[catLabel] || 0) + totalItem;

          if (!produtosMap[prodNome]) {
            produtosMap[prodNome] = { nome: prodNome, quantidade: 0, valor: 0 };
          }
          produtosMap[prodNome].quantidade += qtd;
          produtosMap[prodNome].valor += totalItem;
        });
      });

      const vendasPorCategoria = Object.entries(vendasPorCategoriaMap)
        .map(([categoria, valor]) => ({ categoria, valor: Number(valor.toFixed(2)) }))
        .sort((a, b) => b.valor - a.valor);

      const produtosMaisVendidos = Object.values(produtosMap)
        .map((p) => ({ ...p, valor: Number(p.valor.toFixed(2)) }))
        .sort((a, b) => b.quantidade - a.quantidade)
        .slice(0, 10);

      // 4. Desempenho real dos garçons
      const garcomStats = {};
      usuarios
        .filter((u) => (u.role || u.cargo) === 'garcom')
        .forEach((g) => {
          garcomStats[g.id] = { nome: g.nome, pedidos: 0, valor: 0 };
        });

      pedidosFiltrados.forEach((p) => {
        const gId = p.garcom?.id || p.garcom_id;
        const gNome = p.garcom?.nome;
        if (!gId) return;
        if (!garcomStats[gId]) {
          garcomStats[gId] = { nome: gNome || 'Garçom', pedidos: 0, valor: 0 };
        }
        garcomStats[gId].pedidos += 1;
        garcomStats[gId].valor += parseFloat(p.valor_total) || 0;
      });

      const desempenhoGarcons = Object.values(garcomStats)
        .map((g) => ({
          ...g,
          valor: Number(g.valor.toFixed(2)),
          ticketMedio: g.pedidos > 0 ? Number((g.valor / g.pedidos).toFixed(2)) : 0
        }))
        .sort((a, b) => b.valor - a.valor);

      setDados({
        vendasPorDia,
        vendasPorCategoria,
        produtosMaisVendidos,
        desempenhoGarcons
      });
      setError('');
    } catch (err) {
      console.error('Erro ao buscar relatórios:', err);
      setError('Não foi possível carregar os relatórios.');
    } finally {
      setLoading(false);
    }
  }, [dataInicio, dataFim]);

  useEffect(() => {
    fetchDados();
  }, [fetchDados]);

  const formatarValor = (valor) => `R$ ${(Number(valor) || 0).toFixed(2)}`;
  const totalCategorias = dados.vendasPorCategoria.reduce((acc, curr) => acc + curr.valor, 0);

  if (loading && !dados.vendasPorDia.length) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 3.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
        <AssessmentIcon color="primary" sx={{ fontSize: 32 }} />
        <Box>
          <Typography variant="h4" sx={{ lineHeight: 1.1 }}>Relatórios Gerenciais</Typography>
          <Typography variant="body2" color="text.secondary">
            Métricas reais consolidadas a partir dos pedidos do período
          </Typography>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }}>
          {error}
        </Alert>
      )}

      <Paper sx={{ p: 2.5, mb: 3, borderRadius: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={4}>
            <Typography variant="subtitle1">Período de Análise:</Typography>
          </Grid>
          <Grid item xs={12} sm={4}>
            <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ptBR}>
              <DatePicker
                label="Data Início"
                value={dataInicio}
                onChange={(newValue) => setDataInicio(newValue)}
                renderInput={(params) => <TextField {...params} size="small" fullWidth />}
              />
            </LocalizationProvider>
          </Grid>
          <Grid item xs={12} sm={4}>
            <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ptBR}>
              <DatePicker
                label="Data Fim"
                value={dataFim}
                onChange={(newValue) => setDataFim(newValue)}
                renderInput={(params) => <TextField {...params} size="small" fullWidth />}
              />
            </LocalizationProvider>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ mb: 3, px: 1.5 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)} variant="scrollable" scrollButtons="auto">
          <Tab label="Vendas por Dia" />
          <Tab label="Vendas por Categoria" />
          <Tab label="Produtos Mais Vendidos" />
          <Tab label="Desempenho da Equipe" />
        </Tabs>
      </Paper>

      {/* Vendas por Dia */}
      {tabValue === 0 && (
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h6" gutterBottom>Vendas por Dia</Typography>
          {dados.vendasPorDia.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              Nenhuma venda registrada no período selecionado.
            </Typography>
          ) : (
            <>
              <Box sx={{ height: 360, mt: 2 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dados.vendasPorDia}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                    <XAxis dataKey="data" tickFormatter={formatDateKeyBR} />
                    <YAxis tickFormatter={(v) => `R$ ${v}`} />
                    <Tooltip formatter={(v) => [formatarValor(v), 'Vendas']} labelFormatter={formatDateKeyBR} />
                    <Legend />
                    <Bar dataKey="valor" name="Valor de Vendas" fill="#EA580C" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
              <TableContainer sx={{ mt: 3 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Data</TableCell>
                      <TableCell align="right">Valor</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {dados.vendasPorDia.map((row) => (
                      <TableRow key={row.data}>
                        <TableCell>{formatDateKeyBR(row.data)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                          {formatarValor(row.valor)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}
        </Paper>
      )}

      {/* Vendas por Categoria */}
      {tabValue === 1 && (
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h6" gutterBottom>Vendas por Categoria</Typography>
          {dados.vendasPorCategoria.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              Sem itens vendidos no período selecionado.
            </Typography>
          ) : (
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Box sx={{ height: 360 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dados.vendasPorCategoria}
                        cx="50%"
                        cy="50%"
                        outerRadius={130}
                        dataKey="valor"
                        nameKey="categoria"
                        label={({ name, percent }) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                      >
                        {dados.vendasPorCategoria.map((entry, idx) => (
                          <Cell key={entry.categoria} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => [formatarValor(v), 'Valor']} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </Box>
              </Grid>
              <Grid item xs={12} md={6}>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Categoria</TableCell>
                        <TableCell align="right">Valor</TableCell>
                        <TableCell align="right">Participação</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {dados.vendasPorCategoria.map((row) => (
                        <TableRow key={row.categoria}>
                          <TableCell>{row.categoria}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>{formatarValor(row.valor)}</TableCell>
                          <TableCell align="right">
                            {totalCategorias > 0 ? `${((row.valor / totalCategorias) * 100).toFixed(1)}%` : '0.0%'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Grid>
            </Grid>
          )}
        </Paper>
      )}

      {/* Produtos Mais Vendidos */}
      {tabValue === 2 && (
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h6" gutterBottom>Top 10 Produtos Mais Vendidos</Typography>
          {dados.produtosMaisVendidos.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              Sem dados de produtos vendidos no período.
            </Typography>
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Produto</TableCell>
                      <TableCell align="right">Quantidade</TableCell>
                      <TableCell align="right">Receita Total</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {dados.produtosMaisVendidos.map((row) => (
                      <TableRow key={row.nome}>
                        <TableCell sx={{ fontWeight: 600 }}>{row.nome}</TableCell>
                        <TableCell align="right">{row.quantidade}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{formatarValor(row.valor)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <Box sx={{ height: 360, mt: 3 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dados.produtosMaisVendidos} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="nome" width={160} />
                    <Tooltip formatter={(v, n) => [n === 'quantidade' ? v : formatarValor(v), n === 'quantidade' ? 'Quantidade' : 'Receita']} />
                    <Legend />
                    <Bar dataKey="quantidade" name="Quantidade" fill="#EA580C" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </>
          )}
        </Paper>
      )}

      {/* Desempenho dos Garçons */}
      {tabValue === 3 && (
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h6" gutterBottom>Desempenho dos Garçons</Typography>
          {dados.desempenhoGarcons.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              Nenhum pedido atribuído no período.
            </Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Atendente</TableCell>
                    <TableCell align="right">Pedidos</TableCell>
                    <TableCell align="right">Ticket Médio</TableCell>
                    <TableCell align="right">Total Vendido</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {dados.desempenhoGarcons.map((row) => (
                    <TableRow key={row.nome}>
                      <TableCell sx={{ fontWeight: 600 }}>{row.nome}</TableCell>
                      <TableCell align="right">{row.pedidos}</TableCell>
                      <TableCell align="right">{formatarValor(row.ticketMedio)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>{formatarValor(row.valor)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}
    </Container>
  );
}

export default Relatorios;
