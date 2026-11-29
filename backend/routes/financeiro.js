const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const auth = require('../middleware/auth');

const VALID_TIPOS_MOV = ['entrada', 'saida', 'sangria', 'reforco'];

function getHojeSaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

function parseLimit(raw, fallback = 50, max = 500) {
  const num = parseInt(raw, 10);
  if (!Number.isInteger(num) || num <= 0) return fallback;
  return Math.min(num, max);
}

// =============================================
// CATEGORIAS FINANCEIRAS
// =============================================
router.get('/categorias', auth(['admin', 'gerente', 'caixa']), async (req, res) => {
  try {
    const { tipo } = req.query;
    let query = supabase.from('categorias_financeiras').select('*').eq('ativo', true);
    if (tipo && ['receita', 'despesa'].includes(tipo)) {
      query = query.eq('tipo', tipo);
    }
    const { data, error } = await query.order('nome');
    if (error) throw error;
    return res.json(data || []);
  } catch (error) {
    console.error('Erro ao buscar categorias:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar categorias' });
  }
});

router.post('/categorias', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { nome, tipo, descricao } = req.body || {};
    if (!nome || !['receita', 'despesa'].includes(tipo)) {
      return res.status(400).json({ mensagem: 'Nome e tipo válido (receita/despesa) são obrigatórios' });
    }
    const { data, error } = await supabase
      .from('categorias_financeiras')
      .insert({ nome: String(nome).trim(), tipo, descricao: String(descricao || '').trim() })
      .select()
      .single();
    if (error) throw error;
    return res.status(201).json(data);
  } catch (error) {
    console.error('Erro ao criar categoria:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao criar categoria' });
  }
});

// =============================================
// FORMAS DE PAGAMENTO
// =============================================
router.get('/formas-pagamento', auth(), async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('formas_pagamento')
      .select('*')
      .eq('ativo', true)
      .order('nome');
    if (error) throw error;
    return res.json(data || []);
  } catch (error) {
    console.error('Erro ao buscar formas de pagamento:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar formas de pagamento' });
  }
});

// =============================================
// CAIXA
// =============================================
router.get('/caixa/atual', auth(['admin', 'gerente', 'caixa']), async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('caixa')
      .select(`
        *,
        usuario_abertura:usuarios!caixa_usuario_abertura_id_fkey(id, nome),
        movimentacoes:movimentacoes_caixa(*)
      `)
      .eq('status', 'aberto')
      .order('data_abertura', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return res.json(data || null);
  } catch (error) {
    console.error('Erro ao buscar caixa atual:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar caixa atual' });
  }
});

router.get('/caixa', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { data_inicio, data_fim } = req.query;
    const limit = parseLimit(req.query.limit, 30, 200);

    let query = supabase
      .from('caixa')
      .select(`
        *,
        usuario_abertura:usuarios!caixa_usuario_abertura_id_fkey(id, nome),
        usuario_fechamento:usuarios!caixa_usuario_fechamento_id_fkey(id, nome)
      `)
      .order('data_abertura', { ascending: false })
      .limit(limit);

    if (data_inicio) query = query.gte('data_abertura', data_inicio);
    if (data_fim) query = query.lte('data_abertura', data_fim);

    const { data, error } = await query;
    if (error) throw error;
    return res.json(data || []);
  } catch (error) {
    console.error('Erro ao buscar histórico de caixas:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar histórico de caixas' });
  }
});

router.post('/caixa/abrir', auth(['admin', 'gerente', 'caixa']), async (req, res) => {
  try {
    const { valor_abertura = 0, observacoes = '' } = req.body || {};
    const valorNum = Number(valor_abertura);

    if (!Number.isFinite(valorNum) || valorNum < 0) {
      return res.status(400).json({ mensagem: 'Valor de abertura deve ser um número maior ou igual a zero' });
    }

    const { data: caixaAberto } = await supabase
      .from('caixa')
      .select('id')
      .eq('status', 'aberto')
      .limit(1)
      .maybeSingle();

    if (caixaAberto) {
      return res.status(400).json({ mensagem: 'Já existe um caixa aberto. Feche-o antes de abrir outro.' });
    }

    const { data, error } = await supabase
      .from('caixa')
      .insert({
        usuario_abertura_id: req.usuario.id,
        valor_abertura: valorNum,
        valor_sistema: valorNum,
        observacoes: String(observacoes || '').trim()
      })
      .select()
      .single();

    if (error) throw error;
    return res.status(201).json(data);
  } catch (error) {
    console.error('Erro ao abrir caixa:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao abrir caixa' });
  }
});

router.post('/caixa/fechar', auth(['admin', 'gerente', 'caixa']), async (req, res) => {
  try {
    const { valor_fechamento = 0, observacoes = '' } = req.body || {};
    const valorNum = Number(valor_fechamento);

    if (!Number.isFinite(valorNum) || valorNum < 0) {
      return res.status(400).json({ mensagem: 'Valor de fechamento inválido' });
    }

    const { data: caixaAberto, error: erroBusca } = await supabase
      .from('caixa')
      .select('*')
      .eq('status', 'aberto')
      .limit(1)
      .maybeSingle();

    if (erroBusca || !caixaAberto) {
      return res.status(400).json({ mensagem: 'Não há caixa aberto para fechar.' });
    }

    const valorSistema = parseFloat(caixaAberto.valor_sistema) || 0;
    const diferenca = valorNum - valorSistema;
    const obsAnterior = caixaAberto.observacoes ? String(caixaAberto.observacoes).trim() : '';
    const obsNova = String(observacoes || '').trim();
    const obsFinal = [obsAnterior, obsNova].filter(Boolean).join('\n');

    const { data, error } = await supabase
      .from('caixa')
      .update({
        data_fechamento: new Date().toISOString(),
        usuario_fechamento_id: req.usuario.id,
        valor_fechamento: valorNum,
        diferenca,
        status: 'fechado',
        observacoes: obsFinal
      })
      .eq('id', caixaAberto.id)
      .select()
      .single();

    if (error) throw error;
    return res.json(data);
  } catch (error) {
    console.error('Erro ao fechar caixa:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao fechar caixa' });
  }
});

// =============================================
// MOVIMENTAÇÕES DO CAIXA
// =============================================
router.get('/movimentacoes', auth(['admin', 'gerente', 'caixa']), async (req, res) => {
  try {
    const { caixa_id } = req.query;
    const limit = parseLimit(req.query.limit, 200, 500);

    let query = supabase
      .from('movimentacoes_caixa')
      .select(`
        *,
        forma_pagamento:formas_pagamento(id, nome),
        usuario:usuarios(id, nome)
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (caixa_id) {
      query = query.eq('caixa_id', caixa_id);
    }

    const { data, error } = await query;
    if (error) throw error;
    return res.json(data || []);
  } catch (error) {
    console.error('Erro ao buscar movimentações:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar movimentações' });
  }
});

router.post('/movimentacoes', auth(['admin', 'gerente', 'caixa']), async (req, res) => {
  try {
    const { tipo, valor, descricao, forma_pagamento_id, pedido_id } = req.body || {};
    const valorNum = Number(valor);

    if (!VALID_TIPOS_MOV.includes(tipo) || !Number.isFinite(valorNum) || valorNum <= 0 || !String(descricao || '').trim()) {
      return res.status(400).json({ mensagem: 'Tipo válido, valor positivo e descrição são obrigatórios' });
    }

    const { data: caixaAberto, error: erroBusca } = await supabase
      .from('caixa')
      .select('id')
      .eq('status', 'aberto')
      .limit(1)
      .maybeSingle();

    if (erroBusca || !caixaAberto) {
      return res.status(400).json({ mensagem: 'Não há caixa aberto. Abra o caixa antes de registrar movimentações.' });
    }

    const { data, error } = await supabase
      .from('movimentacoes_caixa')
      .insert({
        caixa_id: caixaAberto.id,
        tipo,
        valor: valorNum,
        descricao: String(descricao).trim(),
        forma_pagamento_id: forma_pagamento_id || null,
        pedido_id: pedido_id || null,
        usuario_id: req.usuario.id
      })
      .select()
      .single();

    if (error) throw error;
    return res.status(201).json(data);
  } catch (error) {
    console.error('Erro ao registrar movimentação:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao registrar movimentação' });
  }
});

// =============================================
// CONTAS A PAGAR
// =============================================
router.get('/contas-pagar', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { status, data_inicio, data_fim } = req.query;
    const limit = parseLimit(req.query.limit, 100, 500);

    let query = supabase
      .from('contas_pagar')
      .select(`
        *,
        categoria:categorias_financeiras(id, nome),
        forma_pagamento:formas_pagamento(id, nome)
      `)
      .order('data_vencimento', { ascending: true })
      .limit(limit);

    if (status) query = query.eq('status', status);
    if (data_inicio) query = query.gte('data_vencimento', data_inicio);
    if (data_fim) query = query.lte('data_vencimento', data_fim);

    const { data, error } = await query;
    if (error) throw error;
    return res.json(data || []);
  } catch (error) {
    console.error('Erro ao buscar contas a pagar:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar contas a pagar' });
  }
});

router.post('/contas-pagar', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { descricao, fornecedor, valor, data_vencimento, categoria_id, observacoes } = req.body || {};
    const valorNum = Number(valor);

    if (!String(descricao || '').trim() || !Number.isFinite(valorNum) || valorNum <= 0 || !data_vencimento) {
      return res.status(400).json({ mensagem: 'Descrição, valor positivo e data de vencimento são obrigatórios' });
    }

    const { data, error } = await supabase
      .from('contas_pagar')
      .insert({
        descricao: String(descricao).trim(),
        fornecedor: fornecedor ? String(fornecedor).trim() : null,
        valor: valorNum,
        data_vencimento,
        categoria_id: categoria_id || null,
        observacoes: String(observacoes || '').trim()
      })
      .select()
      .single();

    if (error) throw error;
    return res.status(201).json(data);
  } catch (error) {
    console.error('Erro ao criar conta a pagar:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao criar conta a pagar' });
  }
});

router.put('/contas-pagar/:id', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { id } = req.params;
    const { data: existente } = await supabase.from('contas_pagar').select('status').eq('id', id).maybeSingle();
    if (!existente) return res.status(404).json({ mensagem: 'Conta não encontrada' });
    if (existente.status === 'pago') {
      return res.status(400).json({ mensagem: 'Não é possível editar uma conta já paga' });
    }

    const { descricao, fornecedor, valor, data_vencimento, categoria_id, observacoes } = req.body || {};
    const valorNum = Number(valor);
    if (!String(descricao || '').trim() || !Number.isFinite(valorNum) || valorNum <= 0 || !data_vencimento) {
      return res.status(400).json({ mensagem: 'Dados inválidos para atualizar conta' });
    }

    const { data, error } = await supabase
      .from('contas_pagar')
      .update({
        descricao: String(descricao).trim(),
        fornecedor: fornecedor ? String(fornecedor).trim() : null,
        valor: valorNum,
        data_vencimento,
        categoria_id: categoria_id || null,
        observacoes: String(observacoes || '').trim()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return res.json(data);
  } catch (error) {
    console.error('Erro ao atualizar conta a pagar:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao atualizar conta a pagar' });
  }
});

router.patch('/contas-pagar/:id/pagar', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { id } = req.params;
    const { forma_pagamento_id, data_pagamento } = req.body || {};

    const { data: contaAtual } = await supabase.from('contas_pagar').select('*').eq('id', id).maybeSingle();
    if (!contaAtual) return res.status(404).json({ mensagem: 'Conta não encontrada' });
    if (contaAtual.status === 'pago' || contaAtual.status === 'cancelado') {
      return res.status(400).json({ mensagem: `Esta conta já está com status '${contaAtual.status}'` });
    }

    const { data, error } = await supabase
      .from('contas_pagar')
      .update({
        status: 'pago',
        forma_pagamento_id: forma_pagamento_id || null,
        data_pagamento: data_pagamento || getHojeSaoPaulo()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    const { data: caixaAberto } = await supabase
      .from('caixa')
      .select('id')
      .eq('status', 'aberto')
      .limit(1)
      .maybeSingle();

    if (caixaAberto) {
      const { error: errMov } = await supabase.from('movimentacoes_caixa').insert({
        caixa_id: caixaAberto.id,
        tipo: 'saida',
        valor: data.valor,
        descricao: `Pagamento: ${data.descricao}`,
        forma_pagamento_id: forma_pagamento_id || null,
        usuario_id: req.usuario.id
      });
      if (errMov) console.error('Erro ao lançar saída no caixa:', errMov.message);
    }

    return res.json(data);
  } catch (error) {
    console.error('Erro ao dar baixa na conta a pagar:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao dar baixa na conta' });
  }
});

router.patch('/contas-pagar/:id/cancelar', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('contas_pagar')
      .update({ status: 'cancelado' })
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ mensagem: 'Conta não encontrada' });
    return res.json(data);
  } catch (error) {
    console.error('Erro ao cancelar conta a pagar:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao cancelar conta' });
  }
});

router.delete('/contas-pagar/:id', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { id } = req.params;
    const { data: existente } = await supabase.from('contas_pagar').select('status').eq('id', id).maybeSingle();
    if (!existente) return res.status(404).json({ mensagem: 'Conta não encontrada' });
    if (existente.status === 'pago') {
      return res.status(400).json({ mensagem: 'Não é possível excluir uma conta já paga' });
    }

    const { error } = await supabase.from('contas_pagar').delete().eq('id', id);
    if (error) throw error;
    return res.json({ mensagem: 'Conta deletada com sucesso' });
  } catch (error) {
    console.error('Erro ao deletar conta a pagar:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao deletar conta' });
  }
});

// =============================================
// CONTAS A RECEBER
// =============================================
router.get('/contas-receber', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { status, data_inicio, data_fim } = req.query;
    const limit = parseLimit(req.query.limit, 100, 500);

    let query = supabase
      .from('contas_receber')
      .select(`
        *,
        categoria:categorias_financeiras(id, nome),
        forma_pagamento:formas_pagamento(id, nome)
      `)
      .order('data_vencimento', { ascending: true })
      .limit(limit);

    if (status) query = query.eq('status', status);
    if (data_inicio) query = query.gte('data_vencimento', data_inicio);
    if (data_fim) query = query.lte('data_vencimento', data_fim);

    const { data, error } = await query;
    if (error) throw error;
    return res.json(data || []);
  } catch (error) {
    console.error('Erro ao buscar contas a receber:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar contas a receber' });
  }
});

router.post('/contas-receber', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { descricao, cliente, valor, data_vencimento, categoria_id, pedido_id, observacoes } = req.body || {};
    const valorNum = Number(valor);

    if (!String(descricao || '').trim() || !Number.isFinite(valorNum) || valorNum <= 0 || !data_vencimento) {
      return res.status(400).json({ mensagem: 'Descrição, valor positivo e data de vencimento são obrigatórios' });
    }

    const { data, error } = await supabase
      .from('contas_receber')
      .insert({
        descricao: String(descricao).trim(),
        cliente: cliente ? String(cliente).trim() : null,
        valor: valorNum,
        data_vencimento,
        categoria_id: categoria_id || null,
        pedido_id: pedido_id || null,
        observacoes: String(observacoes || '').trim()
      })
      .select()
      .single();

    if (error) throw error;
    return res.status(201).json(data);
  } catch (error) {
    console.error('Erro ao criar conta a receber:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao criar conta a receber' });
  }
});

router.put('/contas-receber/:id', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { id } = req.params;
    const { data: existente } = await supabase.from('contas_receber').select('status').eq('id', id).maybeSingle();
    if (!existente) return res.status(404).json({ mensagem: 'Conta não encontrada' });
    if (existente.status === 'recebido') {
      return res.status(400).json({ mensagem: 'Não é possível editar uma conta já recebida' });
    }

    const { descricao, cliente, valor, data_vencimento, categoria_id, observacoes } = req.body || {};
    const valorNum = Number(valor);
    if (!String(descricao || '').trim() || !Number.isFinite(valorNum) || valorNum <= 0 || !data_vencimento) {
      return res.status(400).json({ mensagem: 'Dados inválidos para atualizar conta' });
    }

    const { data, error } = await supabase
      .from('contas_receber')
      .update({
        descricao: String(descricao).trim(),
        cliente: cliente ? String(cliente).trim() : null,
        valor: valorNum,
        data_vencimento,
        categoria_id: categoria_id || null,
        observacoes: String(observacoes || '').trim()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return res.json(data);
  } catch (error) {
    console.error('Erro ao atualizar conta a receber:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao atualizar conta a receber' });
  }
});

router.patch('/contas-receber/:id/receber', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { id } = req.params;
    const { forma_pagamento_id, data_recebimento } = req.body || {};

    const { data: contaAtual } = await supabase.from('contas_receber').select('*').eq('id', id).maybeSingle();
    if (!contaAtual) return res.status(404).json({ mensagem: 'Conta não encontrada' });
    if (contaAtual.status === 'recebido' || contaAtual.status === 'cancelado') {
      return res.status(400).json({ mensagem: `Esta conta já está com status '${contaAtual.status}'` });
    }

    const { data, error } = await supabase
      .from('contas_receber')
      .update({
        status: 'recebido',
        forma_pagamento_id: forma_pagamento_id || null,
        data_recebimento: data_recebimento || getHojeSaoPaulo()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    const { data: caixaAberto } = await supabase
      .from('caixa')
      .select('id')
      .eq('status', 'aberto')
      .limit(1)
      .maybeSingle();

    if (caixaAberto) {
      const { error: errMov } = await supabase.from('movimentacoes_caixa').insert({
        caixa_id: caixaAberto.id,
        tipo: 'entrada',
        valor: data.valor,
        descricao: `Recebimento: ${data.descricao}`,
        forma_pagamento_id: forma_pagamento_id || null,
        usuario_id: req.usuario.id
      });
      if (errMov) console.error('Erro ao lançar entrada no caixa:', errMov.message);
    }

    return res.json(data);
  } catch (error) {
    console.error('Erro ao dar baixa na conta a receber:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao dar baixa na conta' });
  }
});

router.patch('/contas-receber/:id/cancelar', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('contas_receber')
      .update({ status: 'cancelado' })
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ mensagem: 'Conta não encontrada' });
    return res.json(data);
  } catch (error) {
    console.error('Erro ao cancelar conta a receber:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao cancelar conta' });
  }
});

router.delete('/contas-receber/:id', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { id } = req.params;
    const { data: existente } = await supabase.from('contas_receber').select('status').eq('id', id).maybeSingle();
    if (!existente) return res.status(404).json({ mensagem: 'Conta não encontrada' });
    if (existente.status === 'recebido') {
      return res.status(400).json({ mensagem: 'Não é possível excluir uma conta já recebida' });
    }

    const { error } = await supabase.from('contas_receber').delete().eq('id', id);
    if (error) throw error;
    return res.json({ mensagem: 'Conta deletada com sucesso' });
  } catch (error) {
    console.error('Erro ao deletar conta a receber:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao deletar conta' });
  }
});

// =============================================
// DASHBOARD E FLUXO DE CAIXA
// =============================================
router.get('/dashboard', auth(), async (req, res) => {
  try {
    const hoje = getHojeSaoPaulo();
    const isAdminOuGerente = ['admin', 'gerente', 'caixa'].includes(req.usuario.role);

    const [
      pedidosRes,
      caixaRes,
      pagarRes,
      receberRes,
      mesasRes,
      produtosRes,
      pedidosRecentesRes,
      mesasAtivasRes
    ] = await Promise.all([
      supabase
        .from('pedidos')
        .select('id, valor_total, status')
        .gte('created_at', `${hoje}T00:00:00-03:00`)
        .lte('created_at', `${hoje}T23:59:59.999-03:00`),
      supabase.from('caixa').select('*').eq('status', 'aberto').limit(1).maybeSingle(),
      supabase.from('contas_pagar').select('id, valor, data_vencimento').eq('status', 'pendente'),
      supabase.from('contas_receber').select('id, valor, data_vencimento').eq('status', 'pendente'),
      supabase.from('mesas').select('id').in('status', ['ocupada', 'em_atendimento']),
      supabase.from('produtos').select('id').eq('disponivel', true),
      supabase
        .from('pedidos')
        .select('id, codigo, status, valor_total, created_at, mesa:mesa_id(numero)')
        .order('created_at', { ascending: false })
        .limit(6),
      supabase
        .from('mesas')
        .select('id, numero, status, capacidade, tempo_ocupacao_inicio, garcom:garcom_id(nome)')
        .in('status', ['ocupada', 'em_atendimento', 'aguardando_atendimento'])
        .order('numero')
        .limit(8)
    ]);

    const pedidosHoje = (pedidosRes.data || []).filter((p) => p.status !== 'cancelado');
    const faturamentoHoje = pedidosHoje.reduce((sum, p) => sum + (parseFloat(p.valor_total) || 0), 0);
    const totalAPagar = (pagarRes.data || []).reduce((sum, c) => sum + (parseFloat(c.valor) || 0), 0);
    const totalAReceber = (receberRes.data || []).reduce((sum, c) => sum + (parseFloat(c.valor) || 0), 0);
    const contasVencendoHoje = (pagarRes.data || []).filter((c) => c.data_vencimento === hoje).length;

    return res.json({
      pedidosHoje: pedidosHoje.length,
      faturamentoHoje: isAdminOuGerente ? faturamentoHoje : 0,
      mesasOcupadas: (mesasRes.data || []).length,
      produtosAtivos: (produtosRes.data || []).length,
      caixaAberto: !!caixaRes.data,
      saldoCaixa: isAdminOuGerente && caixaRes.data ? (parseFloat(caixaRes.data.valor_sistema) || 0) : 0,
      totalAPagar: isAdminOuGerente ? totalAPagar : 0,
      totalAReceber: isAdminOuGerente ? totalAReceber : 0,
      contasVencendoHoje: isAdminOuGerente ? contasVencendoHoje : 0,
      saldoGeral: isAdminOuGerente ? (totalAReceber - totalAPagar) : 0,
      pedidosRecentes: pedidosRecentesRes.data || [],
      mesasAtivas: mesasAtivasRes.data || []
    });
  } catch (error) {
    console.error('Erro ao buscar dados do dashboard:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar dados do dashboard' });
  }
});

router.get('/fluxo-caixa', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { data_inicio, data_fim } = req.query;
    if (!data_inicio || !data_fim) {
      return res.status(400).json({ mensagem: 'Data início e data fim são obrigatórias' });
    }

    const inicioIso = data_inicio.includes('T') ? data_inicio : `${data_inicio}T00:00:00-03:00`;
    const fimIso = data_fim.includes('T') ? data_fim : `${data_fim}T23:59:59.999-03:00`;

    const [movRes, pagasRes, recebidasRes] = await Promise.all([
      supabase
        .from('movimentacoes_caixa')
        .select('*, forma_pagamento:formas_pagamento(id, nome)')
        .gte('created_at', inicioIso)
        .lte('created_at', fimIso)
        .order('created_at'),
      supabase
        .from('contas_pagar')
        .select('*')
        .eq('status', 'pago')
        .gte('data_pagamento', data_inicio.slice(0, 10))
        .lte('data_pagamento', data_fim.slice(0, 10)),
      supabase
        .from('contas_receber')
        .select('*')
        .eq('status', 'recebido')
        .gte('data_recebimento', data_inicio.slice(0, 10))
        .lte('data_recebimento', data_fim.slice(0, 10))
    ]);

    if (movRes.error) throw movRes.error;

    const movimentacoes = movRes.data || [];
    const totalEntradas = movimentacoes
      .filter((m) => ['entrada', 'reforco'].includes(m.tipo))
      .reduce((sum, m) => sum + (parseFloat(m.valor) || 0), 0);

    const totalSaidas = movimentacoes
      .filter((m) => ['saida', 'sangria'].includes(m.tipo))
      .reduce((sum, m) => sum + (parseFloat(m.valor) || 0), 0);

    return res.json({
      movimentacoes,
      contasPagas: pagasRes.data || [],
      contasRecebidas: recebidasRes.data || [],
      resumo: {
        totalEntradas,
        totalSaidas,
        saldo: totalEntradas - totalSaidas
      }
    });
  } catch (error) {
    console.error('Erro ao buscar fluxo de caixa:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar fluxo de caixa' });
  }
});

module.exports = router;
