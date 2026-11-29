const supabase = require('../config/supabase');

const VALID_STATUS = ['livre', 'ocupada', 'reservada', 'aguardando_atendimento', 'em_atendimento'];

function sanitizeMesaPayload(body) {
  const payload = {};
  if (body.numero !== undefined) {
    const num = parseInt(body.numero, 10);
    if (!Number.isInteger(num) || num <= 0) {
      throw new Error('Número da mesa inválido');
    }
    payload.numero = num;
  }
  if (body.capacidade !== undefined) {
    const cap = parseInt(body.capacidade, 10);
    if (!Number.isInteger(cap) || cap <= 0) {
      throw new Error('Capacidade da mesa inválida');
    }
    payload.capacidade = cap;
  }
  if (body.status !== undefined) {
    if (!VALID_STATUS.includes(body.status)) {
      throw new Error('Status da mesa inválido');
    }
    payload.status = body.status;
  }
  return payload;
}

const mesasService = {
  VALID_STATUS,

  async obterTodas() {
    const { data, error } = await supabase
      .from('mesas')
      .select('*, garcom:garcom_id(id, nome)')
      .order('numero');

    if (error) throw error;
    return data || [];
  },

  async obterPorId(id) {
    const { data, error } = await supabase
      .from('mesas')
      .select('*, garcom:garcom_id(id, nome)')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async criar(mesa) {
    const dados = sanitizeMesaPayload(mesa);
    const { data, error } = await supabase
      .from('mesas')
      .insert([dados])
      .select('*, garcom:garcom_id(id, nome)')
      .single();

    if (error) throw error;
    return data;
  },

  async atualizar(id, mesa) {
    const dados = sanitizeMesaPayload(mesa);
    dados.updated_at = new Date().toISOString();
    const { data, error } = await supabase
      .from('mesas')
      .update(dados)
      .eq('id', id)
      .select('*, garcom:garcom_id(id, nome)')
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async atualizarStatus(id, status, garcomId = null) {
    if (!VALID_STATUS.includes(status)) {
      throw new Error('Status da mesa inválido');
    }

    const mesaAtual = await this.obterPorId(id);
    if (!mesaAtual) {
      return null;
    }

    const updateData = {
      status,
      updated_at: new Date().toISOString()
    };

    if (status === 'ocupada' || status === 'em_atendimento') {
      if (!mesaAtual.tempo_ocupacao_inicio || mesaAtual.status === 'livre') {
        updateData.tempo_ocupacao_inicio = new Date().toISOString();
      }
      updateData.tempo_ocupacao_fim = null;
      if (garcomId) {
        updateData.garcom_id = garcomId;
      }
    } else if (status === 'livre') {
      updateData.garcom_id = null;
      if (mesaAtual.status === 'ocupada' || mesaAtual.status === 'em_atendimento') {
        updateData.tempo_ocupacao_fim = new Date().toISOString();
      }
    } else if (garcomId) {
      updateData.garcom_id = garcomId;
    }

    const { data, error } = await supabase
      .from('mesas')
      .update(updateData)
      .eq('id', id)
      .select('*, garcom:garcom_id(id, nome)')
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async excluir(id) {
    const { error } = await supabase
      .from('mesas')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  },

  async obterPorStatus(status) {
    const { data, error } = await supabase
      .from('mesas')
      .select('*, garcom:garcom_id(id, nome)')
      .eq('status', status)
      .order('numero');

    if (error) throw error;
    return data || [];
  },

  async obterPorGarcom(garcomId) {
    const { data, error } = await supabase
      .from('mesas')
      .select('*, garcom:garcom_id(id, nome)')
      .eq('garcom_id', garcomId)
      .order('numero');

    if (error) throw error;
    return data || [];
  }
};

module.exports = mesasService;
