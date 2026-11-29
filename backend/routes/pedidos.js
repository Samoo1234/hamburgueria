const express = require('express');
const router = express.Router();
const pedidosService = require('../services/pedidosService');
const mesasService = require('../services/mesasService');
const produtosService = require('../services/produtosService');
const supabase = require('../config/supabase');
const auth = require('../middleware/auth');

async function verificarPedido(req, res, next) {
  try {
    const pedido = await pedidosService.obterPorId(req.params.id);
    if (!pedido) {
      return res.status(404).json({ mensagem: 'Pedido não encontrado' });
    }
    req.pedido = pedido;
    return next();
  } catch (error) {
    console.error('Erro ao buscar pedido:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar pedido' });
  }
}

// Obter todos os pedidos (suporta filtros query)
router.get('/', auth(), async (req, res) => {
  try {
    const { status, mesa, data } = req.query;
    const filtro = {};

    if (status) filtro.status = status;
    if (mesa) filtro.mesa = mesa;

    if (data === 'hoje') {
      const hojeSp = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
      filtro.dataInicio = `${hojeSp}T00:00:00-03:00`;
      filtro.dataFim = `${hojeSp}T23:59:59.999-03:00`;
    }

    const pedidos = await pedidosService.obterTodos(filtro);
    return res.json(pedidos);
  } catch (error) {
    console.error('Erro ao buscar pedidos:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar pedidos' });
  }
});

// Obter pedidos por status (usado nas abas de Pedidos.js)
router.get('/status/:status', auth(), async (req, res) => {
  try {
    const { status } = req.params;
    if (!pedidosService.VALID_STATUS.includes(status)) {
      return res.status(400).json({ mensagem: 'Status inválido' });
    }
    const pedidos = await pedidosService.obterPorStatus(status);
    return res.json(pedidos);
  } catch (error) {
    console.error('Erro ao buscar pedidos por status:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar pedidos por status' });
  }
});

// Obter pedidos por mesa (apenas sessão atual - exclui pedidos já pagos)
router.get('/mesa/:mesaId', auth(), async (req, res) => {
  try {
    const { mesaId } = req.params;
    const { status, incluirPagos } = req.query;
    const filtro = {
      status,
      incluirPagos: incluirPagos === 'true'
    };

    const pedidos = await pedidosService.obterPorMesa(mesaId, filtro);
    return res.json(pedidos);
  } catch (error) {
    console.error('Erro ao buscar pedidos da mesa:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar pedidos da mesa' });
  }
});

// Obter conta atual da mesa (pedidos abertos/não pagos)
router.get('/mesa/:mesaId/conta', auth(), async (req, res) => {
  try {
    const { mesaId } = req.params;
    const mesa = await mesasService.obterPorId(mesaId);
    if (!mesa) {
      return res.status(404).json({ mensagem: 'Mesa não encontrada' });
    }

    const pedidos = (await pedidosService.obterPorMesa(mesaId))
      .filter((p) => !['cancelado', 'pago'].includes(p.status));

    const valorTotal = pedidos.reduce((total, pedido) => total + (parseFloat(pedido.valor_total) || 0), 0);

    return res.json({
      mesa,
      pedidos,
      valorTotal,
      quantidadePedidos: pedidos.length
    });
  } catch (error) {
    console.error('Erro ao buscar conta da mesa:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar conta da mesa' });
  }
});

// Fechar conta da mesa (marca pedidos como 'pago', lança no caixa e libera mesa)
router.post('/mesa/:mesaId/fechar-conta', auth(['caixa', 'admin', 'gerente']), async (req, res) => {
  try {
    const { mesaId } = req.params;
    const { forma_pagamento_id, pagamentos } = req.body || {};

    if (!forma_pagamento_id && (!pagamentos || !Array.isArray(pagamentos) || pagamentos.length === 0)) {
      return res.status(400).json({ mensagem: 'Forma de pagamento ou lista de pagamentos é obrigatória' });
    }

    const mesa = await mesasService.obterPorId(mesaId);
    if (!mesa) {
      return res.status(404).json({ mensagem: 'Mesa não encontrada' });
    }

    // Buscar apenas pedidos da sessão atual (exclui cancelados e já pagos!)
    const { data: pedidos, error: erroPedidos } = await supabase
      .from('pedidos')
      .select('*, itens:itens_pedido(*)')
      .eq('mesa_id', mesaId)
      .not('status', 'in', '("cancelado","pago")');

    if (erroPedidos) throw erroPedidos;

    if (!pedidos || pedidos.length === 0) {
      return res.status(400).json({ mensagem: 'Não há pedidos em aberto para esta mesa' });
    }

    // Recalcular total considerando itens + adicionais para consistência absoluta com o cupom
    const valorTotal = pedidos.reduce((total, pedido) => {
      const totalItens = (pedido.itens || []).reduce((acc, item) => {
        const qtd = Number(item.quantidade) || 1;
        const unit = parseFloat(item.preco_unitario) || 0;
        const adds = Array.isArray(item.adicionais)
          ? item.adicionais.reduce((s, a) => s + (parseFloat(a.preco) || 0), 0)
          : 0;
        return acc + qtd * (unit + adds);
      }, 0);
      return total + (totalItens > 0 ? totalItens : (parseFloat(pedido.valor_total) || 0));
    }, 0);

    let listaPagamentos = [];
    if (pagamentos && Array.isArray(pagamentos) && pagamentos.length > 0) {
      for (const p of pagamentos) {
        const valorNum = Number(p.valor);
        if (!p.forma_pagamento_id || !Number.isFinite(valorNum) || valorNum <= 0) {
          return res.status(400).json({ mensagem: 'Todos os pagamentos devem ter forma válida e valor positivo' });
        }
        listaPagamentos.push({
          forma_pagamento_id: p.forma_pagamento_id,
          valor: valorNum
        });
      }

      const somaPagamentos = listaPagamentos.reduce((total, p) => total + p.valor, 0);
      if (!Number.isFinite(somaPagamentos) || Math.abs(somaPagamentos - valorTotal) > 0.02) {
        return res.status(400).json({
          mensagem: `A soma dos pagamentos (R$ ${somaPagamentos.toFixed(2)}) deve ser igual ao total da conta (R$ ${valorTotal.toFixed(2)})`
        });
      }
    } else {
      listaPagamentos = [{ forma_pagamento_id, valor: valorTotal }];
    }

    // Validar formas de pagamento no banco
    for (const p of listaPagamentos) {
      const { data: formaPagamento, error: erroFormaPag } = await supabase
        .from('formas_pagamento')
        .select('id, nome')
        .eq('id', p.forma_pagamento_id)
        .maybeSingle();

      if (erroFormaPag || !formaPagamento) {
        return res.status(400).json({ mensagem: 'Forma de pagamento inválida' });
      }
      p.nomeFormaPagamento = formaPagamento.nome;
    }

    // Marcar pedidos como 'pago' (fallback seguro para 'entregue' caso migration SQL ainda não tenha sido aplicada)
    const pedidoIds = pedidos.map((p) => p.id);
    let { error: erroUpdatePedidos } = await supabase
      .from('pedidos')
      .update({ status: 'pago', updated_at: new Date().toISOString() })
      .in('id', pedidoIds);

    if (erroUpdatePedidos && /pedidos_status_check|check constraint/i.test(erroUpdatePedidos.message || '')) {
      const fallback = await supabase
        .from('pedidos')
        .update({ status: 'entregue', updated_at: new Date().toISOString() })
        .in('id', pedidoIds);
      erroUpdatePedidos = fallback.error;
    }

    if (erroUpdatePedidos) throw erroUpdatePedidos;

    // Registrar movimentações no caixa aberto (se existir)
    const { data: caixaAberto } = await supabase
      .from('caixa')
      .select('id')
      .eq('status', 'aberto')
      .limit(1)
      .maybeSingle();

    let movimentacaoRegistrada = false;
    if (caixaAberto) {
      const movimentacoes = listaPagamentos.map((p) => ({
        caixa_id: caixaAberto.id,
        tipo: 'entrada',
        valor: p.valor,
        descricao: `Fechamento Mesa ${mesa.numero} - ${p.nomeFormaPagamento} (${pedidos.length} pedido(s))`,
        forma_pagamento_id: p.forma_pagamento_id,
        usuario_id: req.usuario.id
      }));

      const { error: erroMovimentacao } = await supabase
        .from('movimentacoes_caixa')
        .insert(movimentacoes);

      if (erroMovimentacao) {
        console.error('Erro ao registrar movimentação de caixa:', erroMovimentacao.message);
      } else {
        movimentacaoRegistrada = true;
      }
    }

    // Liberar a mesa
    await mesasService.atualizarStatus(mesaId, 'livre', null);

    return res.json({
      mensagem: 'Conta fechada com sucesso',
      valorTotal,
      pagamentos: listaPagamentos.map((p) => ({ formaPagamento: p.nomeFormaPagamento, valor: p.valor })),
      pedidosFinalizados: pedidos.length,
      movimentacaoRegistrada
    });
  } catch (error) {
    console.error('Erro ao fechar conta:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao fechar conta da mesa' });
  }
});

// Obter pedido por ID
router.get('/:id', auth(), verificarPedido, (req, res) => {
  return res.json(req.pedido);
});

// Criar novo pedido (garcom, admin, gerente, caixa)
router.post('/', auth(['garcom', 'admin', 'gerente', 'caixa']), async (req, res) => {
  try {
    const { tipo, mesa: mesaId, cliente, itens, observacoes } = req.body || {};

    if (!tipo || !['online', 'presencial'].includes(tipo)) {
      return res.status(400).json({ mensagem: 'Tipo de pedido inválido' });
    }

    if (!itens || !Array.isArray(itens) || itens.length === 0) {
      return res.status(400).json({ mensagem: 'Itens do pedido são obrigatórios' });
    }

    let mesa = null;
    if (tipo === 'presencial') {
      if (!mesaId) {
        return res.status(400).json({ mensagem: 'Mesa é obrigatória para pedidos presenciais' });
      }
      mesa = await mesasService.obterPorId(mesaId);
      if (!mesa) {
        return res.status(404).json({ mensagem: 'Mesa não encontrada' });
      }
    } else if (tipo === 'online') {
      if (!cliente || !cliente.nome) {
        return res.status(400).json({ mensagem: 'Dados do cliente são obrigatórios para pedidos online' });
      }
    }

    // Validar TODOS os produtos e quantidades ANTES de alterar mesa ou inserir pedido
    const itensPedido = [];
    let valorTotal = 0;

    for (const item of itens) {
      const produto = await produtosService.obterPorId(item.produto);
      if (!produto) {
        return res.status(404).json({ mensagem: `Produto não encontrado: ${item.produto}` });
      }
      if (produto.disponivel === false) {
        return res.status(400).json({ mensagem: `Produto indisponível: ${produto.nome}` });
      }

      const quantidade = parseInt(item.quantidade, 10) || 1;
      if (!Number.isInteger(quantidade) || quantidade <= 0 || quantidade > 99) {
        return res.status(400).json({ mensagem: `Quantidade inválida para ${produto.nome}` });
      }

      const precoUnitario = parseFloat(produto.preco) || 0;
      let valorAdicionais = 0;
      const adicionaisLimpos = [];

      if (item.adicionais && Array.isArray(item.adicionais)) {
        for (const adicional of item.adicionais) {
          const precoAd = parseFloat(adicional.preco);
          if (!adicional.nome || !Number.isFinite(precoAd) || precoAd < 0 || precoAd > 100) {
            return res.status(400).json({ mensagem: 'Adicional inválido no pedido' });
          }
          valorAdicionais += precoAd;
          adicionaisLimpos.push({
            nome: String(adicional.nome).trim().slice(0, 60),
            preco: precoAd
          });
        }
      }

      valorTotal += quantidade * (precoUnitario + valorAdicionais);

      itensPedido.push({
        produto_id: produto.id,
        quantidade,
        preco_unitario: precoUnitario,
        observacoes: String(item.observacoes || '').trim().slice(0, 300),
        adicionais: adicionaisLimpos
      });
    }

    const pedidoSalvo = await pedidosService.criar({
      mesa_id: mesa ? mesa.id : null,
      garcom_id: req.usuario.id,
      cliente: cliente ? (typeof cliente === 'string' ? cliente : cliente.nome) : null,
      itens: itensPedido,
      valor_total: valorTotal,
      observacoes: String(observacoes || '').trim().slice(0, 500)
    });

    // Atualizar status da mesa somente após pedido salvo com sucesso
    if (mesa && (mesa.status === 'livre' || mesa.status === 'reservada')) {
      await mesasService.atualizarStatus(mesa.id, 'ocupada', req.usuario.id);
    }

    const io = req.app.get('io');
    if (io) io.emit('atualizacaoPedido', pedidoSalvo);

    return res.status(201).json(pedidoSalvo);
  } catch (error) {
    console.error('Erro ao criar pedido:', error.message);
    return res.status(400).json({ mensagem: error.message || 'Erro ao criar pedido' });
  }
});

// Atualizar status do pedido (RBAC: todos os cargos operacionais autenticados)
router.patch('/:id/status', auth(['admin', 'gerente', 'cozinheiro', 'garcom', 'caixa']), verificarPedido, async (req, res) => {
  try {
    const { status } = req.body || {};
    const statusValidos = ['pendente', 'em_preparo', 'pronto', 'entregue', 'cancelado'];

    if (!status || !statusValidos.includes(status)) {
      return res.status(400).json({ mensagem: 'Status inválido' });
    }

    if (req.pedido.status === 'pago') {
      return res.status(400).json({ mensagem: 'Não é possível alterar o status de um pedido já pago' });
    }

    const pedidoAtualizado = await pedidosService.atualizarStatus(req.params.id, status);

    const io = req.app.get('io');
    if (io) io.emit('statusPedidoAtualizado', pedidoAtualizado);

    return res.json(pedidoAtualizado);
  } catch (error) {
    console.error('Erro ao atualizar status:', error.message);
    return res.status(400).json({ mensagem: 'Erro ao atualizar status do pedido' });
  }
});

// Cancelar pedido (admin, gerente, garcom, caixa)
router.patch('/:id/cancelar', auth(['admin', 'gerente', 'garcom', 'caixa']), verificarPedido, async (req, res) => {
  try {
    if (['entregue', 'pago', 'cancelado'].includes(req.pedido.status)) {
      return res.status(400).json({ mensagem: 'Não é possível cancelar um pedido entregue, pago ou já cancelado' });
    }

    const pedidoAtualizado = await pedidosService.cancelar(req.params.id);

    const io = req.app.get('io');
    if (io) io.emit('statusPedidoAtualizado', pedidoAtualizado);

    return res.json({
      mensagem: 'Pedido cancelado com sucesso',
      pedido: pedidoAtualizado
    });
  } catch (error) {
    console.error('Erro ao cancelar pedido:', error.message);
    return res.status(400).json({ mensagem: 'Erro ao cancelar pedido' });
  }
});

module.exports = router;
