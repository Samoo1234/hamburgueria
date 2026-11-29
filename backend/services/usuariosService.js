const supabase = require('../config/supabase');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const SAFE_USER_COLUMNS = 'id, nome, email, role, cargo, ativo, telefone, data_contratacao, created_at, updated_at';
const VALID_ROLES = ['admin', 'gerente', 'garcom', 'cozinheiro', 'caixa'];

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET não configurado no servidor');
  }
  return secret;
}

const usuariosService = {
  async obterTodos(filtro = {}) {
    let query = supabase
      .from('usuarios')
      .select(SAFE_USER_COLUMNS)
      .order('nome');

    if (filtro.role && VALID_ROLES.includes(filtro.role)) {
      query = query.eq('role', filtro.role);
    }
    if (filtro.ativo !== undefined) {
      query = query.eq('ativo', Boolean(filtro.ativo));
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async obterPorId(id, incluirSenha = false) {
    const { data, error } = await supabase
      .from('usuarios')
      .select(incluirSenha ? '*' : SAFE_USER_COLUMNS)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async obterPorEmail(email) {
    const emailNormalizado = String(email || '').trim().toLowerCase();
    const { data, error } = await supabase
      .from('usuarios')
      .select('*')
      .eq('email', emailNormalizado)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async registrar(usuario) {
    const emailNormalizado = String(usuario.email || '').trim().toLowerCase();
    if (!emailNormalizado || !usuario.nome || !usuario.senha) {
      throw new Error('Nome, email e senha são obrigatórios');
    }

    const role = VALID_ROLES.includes(usuario.role) ? usuario.role : 'garcom';

    const usuarioExistente = await this.obterPorEmail(emailNormalizado);
    if (usuarioExistente) {
      throw new Error('Email já está em uso');
    }

    const salt = await bcrypt.genSalt(10);
    const senhaHash = await bcrypt.hash(String(usuario.senha), salt);

    const novoUsuario = {
      id: uuidv4(),
      nome: String(usuario.nome).trim(),
      email: emailNormalizado,
      senha: senhaHash,
      role,
      cargo: role,
      ativo: usuario.ativo !== undefined ? Boolean(usuario.ativo) : true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('usuarios')
      .insert([novoUsuario])
      .select(SAFE_USER_COLUMNS)
      .single();

    if (error) throw error;
    return data;
  },

  async login(email, senha) {
    const emailNormalizado = String(email || '').trim().toLowerCase();
    const usuario = await this.obterPorEmail(emailNormalizado);

    if (!usuario) {
      const err = new Error('Credenciais inválidas');
      err.statusCode = 401;
      throw err;
    }

    // Verificar senha ANTES de checar ativo para evitar enumeração de contas
    const senhaValida = await bcrypt.compare(String(senha || ''), usuario.senha);
    if (!senhaValida) {
      const err = new Error('Credenciais inválidas');
      err.statusCode = 401;
      throw err;
    }

    if (!usuario.ativo) {
      const err = new Error('Usuário desativado. Contate o administrador.');
      err.statusCode = 403;
      throw err;
    }

    const roleEfetivo = usuario.role || usuario.cargo || 'garcom';
    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, role: roleEfetivo },
      getJwtSecret(),
      { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRE || '12h' }
    );

    const usuarioRetornado = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      role: roleEfetivo,
      cargo: roleEfetivo,
      ativo: usuario.ativo
    };

    return { usuario: usuarioRetornado, token };
  },

  async atualizar(id, usuario) {
    const dadosAtualizacao = {
      updated_at: new Date().toISOString()
    };

    if (usuario.nome !== undefined && String(usuario.nome).trim()) {
      dadosAtualizacao.nome = String(usuario.nome).trim();
    }
    if (usuario.email !== undefined && String(usuario.email).trim()) {
      dadosAtualizacao.email = String(usuario.email).trim().toLowerCase();
    }
    if (usuario.role !== undefined && VALID_ROLES.includes(usuario.role)) {
      dadosAtualizacao.role = usuario.role;
      dadosAtualizacao.cargo = usuario.role;
    }
    if (usuario.ativo !== undefined) {
      dadosAtualizacao.ativo = Boolean(usuario.ativo);
    }
    if (usuario.senha) {
      const salt = await bcrypt.genSalt(10);
      dadosAtualizacao.senha = await bcrypt.hash(String(usuario.senha), salt);
    }

    const { data, error } = await supabase
      .from('usuarios')
      .update(dadosAtualizacao)
      .eq('id', id)
      .select(SAFE_USER_COLUMNS)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async desativar(id) {
    const { data, error } = await supabase
      .from('usuarios')
      .update({
        ativo: false,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select(SAFE_USER_COLUMNS)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  verificarToken(token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
      return { valido: true, usuario: decoded };
    } catch (error) {
      return { valido: false, error: error.message };
    }
  },

  async obterPorCargo(cargo) {
    const { data, error } = await supabase
      .from('usuarios')
      .select(SAFE_USER_COLUMNS)
      .eq('role', cargo)
      .eq('ativo', true)
      .order('nome');

    if (error) throw error;
    return data || [];
  }
};

module.exports = usuariosService;
