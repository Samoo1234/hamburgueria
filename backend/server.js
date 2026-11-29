const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const socketio = require('socket.io');
const http = require('http');

// Carregar variáveis de ambiente de backend/.env antes de importar qualquer serviço
dotenv.config({ path: path.resolve(__dirname, '.env') });

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('Erro crítico: JWT_SECRET não configurado ou inseguro em backend/.env');
  process.exit(1);
}

const usuariosService = require('./services/usuariosService');

// Origens permitidas para CORS e Socket.IO
const allowedOrigins = [
  process.env.CLIENT_URL,
  process.env.GARCOM_APP_URL,
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001'
].filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Permitir requisições sem Origin (ex: curl/healthcheck/same-origin) ou origens na whitelist
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origem não permitida pelo CORS'));
  },
  credentials: true
};

// Inicialização do app Express
const app = express();
const server = http.createServer(app);
const io = socketio(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Disponibilizar io para rotas REST
app.set('io', io);

// Headers básicos de segurança
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Middleware
app.use(cors(corsOptions));
app.use(express.json({ limit: '100kb' }));

// Rate limiter simples em memória para proteção contra força bruta no login
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 25;

app.use('/api/usuarios/login', (req, res, next) => {
  if (req.method !== 'POST') return next();
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(ip);

  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return next();
  }

  entry.count += 1;
  if (entry.count > MAX_LOGIN_ATTEMPTS) {
    return res.status(429).json({
      mensagem: 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.'
    });
  }
  return next();
});

// Importação de rotas
const produtosRoutes = require('./routes/produtos');
const pedidosRoutes = require('./routes/pedidos');
const mesasRoutes = require('./routes/mesas');
const usuariosRoutes = require('./routes/usuarios');
const financeiroRoutes = require('./routes/financeiro');

// Uso das rotas
app.use('/api/produtos', produtosRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/mesas', mesasRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/financeiro', financeiroRoutes);

// Rota básica de health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', mensagem: 'API da Hamburgueria está funcionando!' });
});

// Autenticação JWT no handshake do Socket.IO
io.use(async (socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.['x-auth-token'] ||
      socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
      return next(new Error('Token não fornecido'));
    }

    const resultado = usuariosService.verificarToken(token);
    if (!resultado.valido) {
      return next(new Error('Token inválido'));
    }

    const usuario = await usuariosService.obterPorId(resultado.usuario.id);
    if (!usuario || !usuario.ativo) {
      return next(new Error('Usuário inativo ou não encontrado'));
    }

    socket.usuario = { id: usuario.id, nome: usuario.nome, role: usuario.role };
    return next();
  } catch (err) {
    return next(new Error('Falha na autenticação do socket'));
  }
});

io.on('connection', (socket) => {
  socket.join(`role:${socket.usuario.role}`);
  socket.on('disconnect', () => {});
});

// Handler 404 JSON
app.use((req, res) => {
  res.status(404).json({ mensagem: 'Rota não encontrada.' });
});

// Handler global de erros (não expõe stack/detalhes internos em produção)
app.use((err, req, res, next) => {
  if (err && err.message === 'Origem não permitida pelo CORS') {
    return res.status(403).json({ mensagem: err.message });
  }
  console.error('Erro não tratado:', err);
  res.status(500).json({ mensagem: 'Erro interno no servidor.' });
});

const PORT = Number(process.env.PORT) || 3333;

server.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
