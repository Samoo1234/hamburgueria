const express = require('express');
const router = express.Router();
const produtosService = require('../services/produtosService');
const auth = require('../middleware/auth');

// Obter todos os produtos (público para /cardapio)
router.get('/', async (req, res) => {
  try {
    const { categoria, disponivel, destaque } = req.query;
    const filtro = {};

    if (categoria) filtro.categoria = categoria;
    if (disponivel !== undefined) filtro.disponivel = disponivel === 'true';
    if (destaque !== undefined) filtro.destaque = destaque === 'true';

    const produtos = await produtosService.obterTodos(filtro);
    return res.json(produtos);
  } catch (error) {
    console.error('Erro ao buscar produtos:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar produtos' });
  }
});

// Obter produtos por categoria
router.get('/categoria/:categoria', async (req, res) => {
  try {
    const produtos = await produtosService.obterPorCategoria(req.params.categoria);
    return res.json(produtos);
  } catch (error) {
    console.error('Erro ao buscar produtos por categoria:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar produtos por categoria' });
  }
});

// Obter produtos em destaque
router.get('/destaques', async (req, res) => {
  try {
    const produtos = await produtosService.obterDestaques();
    return res.json(produtos);
  } catch (error) {
    console.error('Erro ao buscar produtos em destaque:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar produtos em destaque' });
  }
});

// Obter produto por ID
router.get('/:id', async (req, res) => {
  try {
    const produto = await produtosService.obterPorId(req.params.id);
    if (!produto) {
      return res.status(404).json({ mensagem: 'Produto não encontrado' });
    }
    return res.json(produto);
  } catch (error) {
    console.error('Erro ao buscar produto:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar produto' });
  }
});

// Criar novo produto (admin/gerente)
router.post('/', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { nome, preco, categoria } = req.body || {};
    if (!nome || preco === undefined || !categoria) {
      return res.status(400).json({ mensagem: 'Nome, preço e categoria são obrigatórios' });
    }

    const produto = await produtosService.criar(req.body);
    return res.status(201).json(produto);
  } catch (error) {
    console.error('Erro ao criar produto:', error.message);
    return res.status(400).json({ mensagem: error.message || 'Erro ao criar produto' });
  }
});

// Atualizar produto existente (admin/gerente)
router.put('/:id', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const produto = await produtosService.atualizar(req.params.id, req.body);
    if (!produto) {
      return res.status(404).json({ mensagem: 'Produto não encontrado' });
    }
    return res.json(produto);
  } catch (error) {
    console.error('Erro ao atualizar produto:', error.message);
    return res.status(400).json({ mensagem: error.message || 'Erro ao atualizar produto' });
  }
});

// Atualizar disponibilidade do produto (admin/gerente)
router.patch('/:id/disponibilidade', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const { disponivel } = req.body || {};
    if (disponivel === undefined) {
      return res.status(400).json({ mensagem: 'O campo disponivel é obrigatório' });
    }

    const produtoAtualizado = await produtosService.atualizar(req.params.id, {
      disponivel: Boolean(disponivel)
    });

    if (!produtoAtualizado) {
      return res.status(404).json({ mensagem: 'Produto não encontrado' });
    }

    return res.json(produtoAtualizado);
  } catch (error) {
    console.error('Erro ao atualizar disponibilidade:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao atualizar disponibilidade' });
  }
});

// Excluir produto (apenas admin)
router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    await produtosService.excluir(req.params.id);
    return res.json({ mensagem: 'Produto excluído com sucesso' });
  } catch (error) {
    console.error('Erro ao excluir produto:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao excluir produto' });
  }
});

module.exports = router;
