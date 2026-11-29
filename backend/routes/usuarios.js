const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const usuariosService = require('../services/usuariosService');
const auth = require('../middleware/auth');

const VALID_ROLES = ['admin', 'gerente', 'garcom', 'cozinheiro', 'caixa'];

// Login de usuário (nunca logar senhas!)
router.post('/login', async (req, res) => {
  try {
    const { email, senha } = req.body || {};

    if (!email || !senha) {
      return res.status(400).json({ mensagem: 'Email e senha são obrigatórios' });
    }

    const resultado = await usuariosService.login(email, senha);

    return res.json({
      token: resultado.token,
      usuario: resultado.usuario
    });
  } catch (error) {
    const status = error.statusCode || 401;
    return res.status(status).json({
      mensagem: status === 403 ? error.message : 'Email ou senha inválidos'
    });
  }
});

// Verificar se o token JWT é válido (também valida se o usuário ainda está ativo)
router.get('/verificar-token', auth(), async (req, res) => {
  return res.json({
    valido: true,
    usuario: req.usuario
  });
});

// Obter usuário atual
router.get('/me', auth(), async (req, res) => {
  try {
    const usuario = await usuariosService.obterPorId(req.usuario.id);
    if (!usuario) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado' });
    }
    return res.json(usuario);
  } catch (error) {
    console.error('Erro ao buscar perfil:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar usuário' });
  }
});

// Obter garçons disponíveis (antes de /:id para não colidir)
router.get('/garcons/disponiveis', auth(), async (req, res) => {
  try {
    const garcons = await usuariosService.obterPorCargo('garcom');
    return res.json(garcons);
  } catch (error) {
    console.error('Erro ao buscar garçons:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar garçons' });
  }
});

// Obter todos os usuários (apenas admin/gerente; nunca retorna hash de senha)
router.get('/', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { role, ativo } = req.query;
    const filtro = {};
    if (role) filtro.role = role;
    if (ativo !== undefined) filtro.ativo = ativo === 'true';

    const usuarios = await usuariosService.obterTodos(filtro);
    return res.json(usuarios);
  } catch (error) {
    console.error('Erro ao buscar usuários:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar usuários' });
  }
});

// Obter usuário por ID (próprio usuário ou admin/gerente)
router.get('/:id', auth(), async (req, res) => {
  try {
    if (req.usuario.id !== req.params.id && !['admin', 'gerente'].includes(req.usuario.role)) {
      return res.status(403).json({ mensagem: 'Acesso negado. Permissão insuficiente.' });
    }

    const usuario = await usuariosService.obterPorId(req.params.id);
    if (!usuario) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado' });
    }

    return res.json(usuario);
  } catch (error) {
    console.error('Erro ao buscar usuário:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar usuário' });
  }
});

// Criar novo usuário (apenas admin/gerente; gerente não pode criar admin)
router.post('/', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { nome, email, senha, role, ativo } = req.body || {};

    if (!nome || !email || !senha) {
      return res.status(400).json({ mensagem: 'Nome, email e senha são obrigatórios' });
    }
    if (String(senha).length < 6) {
      return res.status(400).json({ mensagem: 'A senha deve ter pelo menos 6 caracteres' });
    }

    const roleAlvo = role || 'garcom';
    if (!VALID_ROLES.includes(roleAlvo)) {
      return res.status(400).json({ mensagem: 'Função inválida' });
    }
    if (roleAlvo === 'admin' && req.usuario.role !== 'admin') {
      return res.status(403).json({ mensagem: 'Apenas administradores podem criar contas de administrador.' });
    }

    const novoUsuario = await usuariosService.registrar({
      nome,
      email,
      senha,
      role: roleAlvo,
      ativo
    });

    return res.status(201).json({
      mensagem: 'Usuário criado com sucesso',
      usuario: novoUsuario
    });
  } catch (error) {
    return res.status(400).json({ mensagem: error.message || 'Erro ao criar usuário' });
  }
});

// Atualizar usuário (próprio usuário ou admin/gerente; protege contra escalação de privilégio)
router.put('/:id', auth(), async (req, res) => {
  try {
    const isSelf = req.usuario.id === req.params.id;
    const isAdmin = req.usuario.role === 'admin';
    const isGerente = req.usuario.role === 'gerente';

    if (!isSelf && !isAdmin && !isGerente) {
      return res.status(403).json({ mensagem: 'Acesso negado. Permissão insuficiente.' });
    }

    const alvo = await usuariosService.obterPorId(req.params.id);
    if (!alvo) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado' });
    }

    if ((alvo.role === 'admin' || alvo.cargo === 'admin') && !isAdmin) {
      return res.status(403).json({ mensagem: 'Apenas administradores podem alterar contas de administrador.' });
    }

    const { nome, email, role, ativo, senha } = req.body || {};
    const dadosAtualizacao = {};
    if (nome !== undefined) dadosAtualizacao.nome = nome;
    if (email !== undefined) dadosAtualizacao.email = email;

    if (isAdmin || isGerente) {
      if (role !== undefined) {
        if (!VALID_ROLES.includes(role)) {
          return res.status(400).json({ mensagem: 'Função inválida' });
        }
        if (role === 'admin' && !isAdmin) {
          return res.status(403).json({ mensagem: 'Apenas administradores podem promover para admin.' });
        }
        dadosAtualizacao.role = role;
      }
      if (ativo !== undefined) {
        if (isSelf && ativo === false) {
          return res.status(400).json({ mensagem: 'Você não pode desativar sua própria conta.' });
        }
        dadosAtualizacao.ativo = Boolean(ativo);
      }
      if (senha && String(senha).length >= 6 && (isAdmin || alvo.role !== 'admin')) {
        dadosAtualizacao.senha = senha;
      }
    }

    const usuario = await usuariosService.atualizar(req.params.id, dadosAtualizacao);
    return res.json({
      mensagem: 'Usuário atualizado com sucesso',
      usuario
    });
  } catch (error) {
    return res.status(400).json({ mensagem: error.message || 'Erro ao atualizar usuário' });
  }
});

// Alternar status ativo/inativo (usado pelo frontend Usuarios.js)
router.patch('/:id/status', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { ativo } = req.body || {};
    if (ativo === undefined) {
      return res.status(400).json({ mensagem: 'O campo ativo é obrigatório' });
    }

    if (req.usuario.id === req.params.id && ativo === false) {
      return res.status(400).json({ mensagem: 'Você não pode desativar sua própria conta.' });
    }

    const alvo = await usuariosService.obterPorId(req.params.id);
    if (!alvo) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado' });
    }

    if ((alvo.role === 'admin' || alvo.cargo === 'admin') && req.usuario.role !== 'admin') {
      return res.status(403).json({ mensagem: 'Apenas administradores podem alterar status de administradores.' });
    }

    const usuario = await usuariosService.atualizar(req.params.id, { ativo: Boolean(ativo) });
    return res.json({ mensagem: 'Status atualizado com sucesso', usuario });
  } catch (error) {
    console.error('Erro ao atualizar status do usuário:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao atualizar status do usuário' });
  }
});

// Alterar senha
router.patch('/:id/senha', auth(), async (req, res) => {
  try {
    const isSelf = req.usuario.id === req.params.id;
    const isAdmin = req.usuario.role === 'admin';
    const isGerente = req.usuario.role === 'gerente';

    if (!isSelf && !isAdmin && !isGerente) {
      return res.status(403).json({ mensagem: 'Acesso negado. Permissão insuficiente.' });
    }

    const { senhaAtual, novaSenha } = req.body || {};
    if (!novaSenha || String(novaSenha).length < 6) {
      return res.status(400).json({ mensagem: 'A nova senha deve ter pelo menos 6 caracteres' });
    }

    const alvo = await usuariosService.obterPorId(req.params.id, true);
    if (!alvo) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado' });
    }

    if ((alvo.role === 'admin' || alvo.cargo === 'admin') && !isAdmin) {
      return res.status(403).json({ mensagem: 'Apenas administradores podem alterar a senha de um administrador.' });
    }

    if (isSelf && !isAdmin) {
      if (!senhaAtual) {
        return res.status(400).json({ mensagem: 'Senha atual é obrigatória' });
      }
      const senhaValida = await bcrypt.compare(String(senhaAtual), alvo.senha);
      if (!senhaValida) {
        return res.status(400).json({ mensagem: 'Senha atual incorreta' });
      }
    }

    await usuariosService.atualizar(req.params.id, { senha: novaSenha });
    return res.json({ mensagem: 'Senha alterada com sucesso' });
  } catch (error) {
    return res.status(400).json({ mensagem: error.message || 'Erro ao alterar senha' });
  }
});

// Desativar usuário (apenas admin/gerente; gerente não pode desativar admin)
router.delete('/:id', auth(['admin', 'gerente']), async (req, res) => {
  try {
    if (req.usuario.id === req.params.id) {
      return res.status(400).json({ mensagem: 'Você não pode desativar sua própria conta.' });
    }

    const alvo = await usuariosService.obterPorId(req.params.id);
    if (!alvo) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado' });
    }

    if ((alvo.role === 'admin' || alvo.cargo === 'admin') && req.usuario.role !== 'admin') {
      return res.status(403).json({ mensagem: 'Apenas administradores podem desativar administradores.' });
    }

    await usuariosService.desativar(req.params.id);
    return res.json({ mensagem: 'Usuário desativado com sucesso' });
  } catch (error) {
    console.error('Erro ao desativar usuário:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao desativar usuário' });
  }
});

module.exports = router;
