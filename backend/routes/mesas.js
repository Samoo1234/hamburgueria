const express = require('express');
const router = express.Router();
const mesasService = require('../services/mesasService');
const auth = require('../middleware/auth');

// Obter todas as mesas
router.get('/', auth(), async (req, res) => {
  try {
    const mesas = await mesasService.obterTodas();
    return res.json(mesas);
  } catch (error) {
    console.error('Erro ao buscar mesas:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar mesas' });
  }
});

// Obter mesas por status
router.get('/status/:status', auth(), async (req, res) => {
  try {
    const mesas = await mesasService.obterPorStatus(req.params.status);
    return res.json(mesas);
  } catch (error) {
    console.error('Erro ao buscar mesas por status:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar mesas por status' });
  }
});

// Obter mesas por garçom
router.get('/garcom/:id', auth(), async (req, res) => {
  try {
    const mesas = await mesasService.obterPorGarcom(req.params.id);
    return res.json(mesas);
  } catch (error) {
    console.error('Erro ao buscar mesas por garçom:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar mesas por garçom' });
  }
});

// Obter mesa por ID
router.get('/:id', auth(), async (req, res) => {
  try {
    const mesa = await mesasService.obterPorId(req.params.id);
    if (!mesa) {
      return res.status(404).json({ mensagem: 'Mesa não encontrada' });
    }
    return res.json(mesa);
  } catch (error) {
    console.error('Erro ao buscar mesa:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao buscar mesa' });
  }
});

// Criar nova mesa (admin/gerente)
router.post('/', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const mesa = await mesasService.criar(req.body || {});
    return res.status(201).json(mesa);
  } catch (error) {
    console.error('Erro ao criar mesa:', error.message);
    return res.status(400).json({ mensagem: error.message || 'Erro ao criar mesa' });
  }
});

// Atualizar mesa existente (admin/gerente)
router.put('/:id', auth(['admin', 'gerente']), async (req, res) => {
  try {
    const mesa = await mesasService.atualizar(req.params.id, req.body || {});
    if (!mesa) {
      return res.status(404).json({ mensagem: 'Mesa não encontrada' });
    }
    return res.json(mesa);
  } catch (error) {
    console.error('Erro ao atualizar mesa:', error.message);
    return res.status(400).json({ mensagem: error.message || 'Erro ao atualizar mesa' });
  }
});

// Atualizar status da mesa
router.patch('/:id/status', auth(['admin', 'gerente', 'garcom', 'caixa']), async (req, res) => {
  try {
    const { status, garcomId } = req.body || {};
    if (!status || !mesasService.VALID_STATUS.includes(status)) {
      return res.status(400).json({ mensagem: 'Status inválido' });
    }

    if (status === 'livre' && !['caixa', 'admin', 'gerente'].includes(req.usuario.role)) {
      return res.status(403).json({
        mensagem: 'Acesso negado. Apenas caixa, admin ou gerente podem liberar mesas.'
      });
    }

    // Garçom só pode atribuir a si mesmo; admin/gerente podem indicar garcomId
    const garcomEfetivo = ['admin', 'gerente'].includes(req.usuario.role)
      ? (garcomId || req.usuario.id)
      : req.usuario.id;

    const mesa = await mesasService.atualizarStatus(
      req.params.id,
      status,
      status === 'livre' ? null : garcomEfetivo
    );

    if (!mesa) {
      return res.status(404).json({ mensagem: 'Mesa não encontrada' });
    }

    const io = req.app.get('io');
    if (io) io.emit('notificacaoMesa', mesa);

    return res.json(mesa);
  } catch (error) {
    console.error('Erro ao atualizar status da mesa:', error.message);
    return res.status(400).json({ mensagem: error.message || 'Erro ao atualizar status da mesa' });
  }
});

// Excluir mesa (apenas admin)
router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    await mesasService.excluir(req.params.id);
    return res.json({ mensagem: 'Mesa excluída com sucesso' });
  } catch (error) {
    console.error('Erro ao excluir mesa:', error.message);
    return res.status(500).json({ mensagem: 'Erro ao excluir mesa' });
  }
});

module.exports = router;
