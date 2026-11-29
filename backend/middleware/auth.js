const usuariosService = require('../services/usuariosService');

/**
 * Middleware único de autenticação e autorização (RBAC) via JWT
 * @param {Array<string>} rolesPermitidos - Roles permitidos para acessar a rota (vazio = qualquer usuário autenticado ativo)
 */
const auth = (rolesPermitidos = []) => {
  return async (req, res, next) => {
    try {
      const authHeader = req.header('Authorization');
      const bearerToken = authHeader && /^Bearer\s+/i.test(authHeader)
        ? authHeader.replace(/^Bearer\s+/i, '').trim()
        : null;
      const token = req.header('x-auth-token') || bearerToken;

      if (!token) {
        return res.status(401).json({ mensagem: 'Acesso negado. Token não fornecido.' });
      }

      const resultado = usuariosService.verificarToken(token);
      if (!resultado.valido) {
        return res.status(401).json({ mensagem: 'Token inválido ou expirado.' });
      }

      const usuario = await usuariosService.obterPorId(resultado.usuario.id);
      if (!usuario) {
        return res.status(401).json({ mensagem: 'Usuário não encontrado.' });
      }

      if (!usuario.ativo) {
        return res.status(403).json({ mensagem: 'Usuário desativado. Contate o administrador.' });
      }

      const roleEfetivo = usuario.role || usuario.cargo;
      if (rolesPermitidos.length > 0 && !rolesPermitidos.includes(roleEfetivo)) {
        return res.status(403).json({ mensagem: 'Acesso negado. Permissão insuficiente.' });
      }

      req.usuario = {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        role: roleEfetivo,
        cargo: roleEfetivo
      };

      return next();
    } catch (error) {
      console.error('Erro no middleware de autenticação:', error.message);
      return res.status(500).json({ mensagem: 'Erro interno no servidor.' });
    }
  };
};

module.exports = auth;
