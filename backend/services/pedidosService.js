const supabase = require('../config/supabase');

const PEDIDO_SELECT = `
  *,
  mesa:mesa_id(id, numero),
  garcom:garcom_id(id, nome),
  itens:itens_pedido(
    id,
    quantidade,
    preco_unitario,
    observacoes,
    adicionais,
    produto:produto_id(id, nome, categoria, imagem)
  )
`;

const VALID_STATUS = ['pendente', 'em_preparo', 'pronto', 'entregue', 'pago', 'cancelado'];

const pedidosService = {
  VALID_STATUS,

  async obterTodos(filtro = {}) {
    let query = supabase
      .from('pedidos')
      .select(PEDIDO_SELECT)
      .order('created_at', { ascending: false });

    if (filtro.status && VALID_STATUS.includes(filtro.status)) {
      query = query.eq('status', filtro.status);
    }
    if (filtro.mesa) {
      query = query.eq('mesa_id', filtro.mesa);
    }
    if (filtro.dataInicio) {
      query = query.gte('created_at', filtro.dataInicio);
    }
    if (filtro.dataFim) {
      query = query.lte('created_at', filtro.dataFim);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async obterPorId(id) {
    const { data, error } = await supabase
      .from('pedidos')
      .select(PEDIDO_SELECT)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async obterPorStatus(status) {
    const { data, error } = await supabase
      .from('pedidos')
      .select(PEDIDO_SELECT)
      .eq('status', status)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async obterPorMesa(mesaId, filtro = {}) {
    let query = supabase
      .from('pedidos')
      .select(PEDIDO_SELECT)
      .eq('mesa_id', mesaId)
      .order('created_at', { ascending: false });

    if (filtro.status && VALID_STATUS.includes(filtro.status)) {
      query = query.eq('status', filtro.status);
    } else if (!filtro.incluirPagos) {
      // Por padrão, exibe apenas pedidos da sessão atual (exclui pagos de sessões anteriores)
      query = query.neq('status', 'pago');
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async criar(pedido) {
    const { data: novoPedido, error: pedidoError } = await supabase
      .from('pedidos')
      .insert([{
        mesa_id: pedido.mesa_id,
        garcom_id: pedido.garcom_id,
        cliente: pedido.cliente || null,
        observacoes: pedido.observacoes || '',
        valor_total: Number(pedido.valor_total || 0),
        status: 'pendente'
      }])
      .select()
      .single();

    if (pedidoError) throw pedidoError;

    try {
      if (pedido.itens && pedido.itens.length > 0) {
        const itensParaInserir = pedido.itens.map((item) => ({
          pedido_id: novoPedido.id,
          produto_id: item.produto_id,
          quantidade: item.quantidade,
          preco_unitario: item.preco_unitario,
          observacoes: item.observacoes || '',
          adicionais: item.adicionais || []
        }));

        const { error: itensError } = await supabase
          .from('itens_pedido')
          .insert(itensParaInserir);

        if (itensError) throw itensError;
      }

      // Garante valor_total sincronizado mesmo se o trigger SQL ainda não tiver sido atualizado
      if (pedido.valor_total !== undefined) {
        await supabase
          .from('pedidos')
          .update({ valor_total: Number(pedido.valor_total) })
          .eq('id', novoPedido.id);
      }

      return await this.obterPorId(novoPedido.id);
    } catch (err) {
      // Rollback manual caso a inserção de itens falhe, evitando pedido órfão
      await supabase.from('pedidos').delete().eq('id', novoPedido.id);
      throw err;
    }
  },

  async atualizarStatus(id, status) {
    if (!VALID_STATUS.includes(status)) {
      throw new Error('Status de pedido inválido');
    }

    const { data, error } = await supabase
      .from('pedidos')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async cancelar(id) {
    return this.atualizarStatus(id, 'cancelado');
  }
};

module.exports = pedidosService;
