const supabase = require('../config/supabase');

const VALID_CATEGORIAS = ['hamburger', 'acompanhamento', 'bebida', 'sobremesa', 'combo'];

function sanitizeProdutoPayload(body, isUpdate = false) {
  const payload = {};
  if (body.nome !== undefined) payload.nome = String(body.nome).trim();
  if (body.descricao !== undefined) payload.descricao = String(body.descricao).trim();
  if (body.preco !== undefined) {
    const preco = Number(body.preco);
    if (!Number.isFinite(preco) || preco < 0) {
      throw new Error('Preço inválido');
    }
    payload.preco = preco;
  }
  if (body.categoria !== undefined) {
    if (!VALID_CATEGORIAS.includes(body.categoria)) {
      throw new Error('Categoria inválida');
    }
    payload.categoria = body.categoria;
  }
  if (body.imagem !== undefined) payload.imagem = String(body.imagem || '').trim();
  if (body.ingredientes !== undefined) {
    payload.ingredientes = Array.isArray(body.ingredientes)
      ? body.ingredientes.map((i) => String(i).trim()).filter(Boolean)
      : [];
  }
  if (body.disponivel !== undefined) payload.disponivel = Boolean(body.disponivel);
  if (body.destaque !== undefined) payload.destaque = Boolean(body.destaque);

  if (isUpdate) {
    payload.updated_at = new Date().toISOString();
  }
  return payload;
}

const produtosService = {
  async obterTodos(filtro = {}) {
    let query = supabase.from('produtos').select('*').order('nome');

    if (filtro.categoria && VALID_CATEGORIAS.includes(filtro.categoria)) {
      query = query.eq('categoria', filtro.categoria);
    }
    if (filtro.disponivel !== undefined) {
      query = query.eq('disponivel', Boolean(filtro.disponivel));
    }
    if (filtro.destaque !== undefined) {
      query = query.eq('destaque', Boolean(filtro.destaque));
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async obterPorCategoria(categoria) {
    const { data, error } = await supabase
      .from('produtos')
      .select('*')
      .eq('categoria', categoria)
      .order('nome');

    if (error) throw error;
    return data || [];
  },

  async obterPorId(id) {
    const { data, error } = await supabase
      .from('produtos')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async criar(produto) {
    const dados = sanitizeProdutoPayload(produto, false);
    const { data, error } = await supabase
      .from('produtos')
      .insert([dados])
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async atualizar(id, produto) {
    const dados = sanitizeProdutoPayload(produto, true);
    const { data, error } = await supabase
      .from('produtos')
      .update(dados)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async excluir(id) {
    const { error } = await supabase
      .from('produtos')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  },

  async obterDestaques() {
    const { data, error } = await supabase
      .from('produtos')
      .select('*')
      .eq('destaque', true)
      .order('nome');

    if (error) throw error;
    return data || [];
  }
};

module.exports = produtosService;
