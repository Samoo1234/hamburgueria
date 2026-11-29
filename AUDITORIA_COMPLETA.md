# Relatório de Auditoria Técnica e de Segurança — Sistema Hamburgueria

**Escopo:** Auditoria completa linha por linha, arquivo por arquivo e validação de fluxo ponta a ponta (E2E) entre **Frontend Web (`frontend/`)**, **Backend API (`backend/`)**, **Garçom App / PWA (`garcom-app/`)**, **Banco de Dados (`supabase/`)** e **Configurações da Raiz**.  
**Data da Auditoria:** 28/11/2026  
**Arquivos Auditados:** 68 arquivos (100% do código-fonte, schemas SQL, scripts e configurações, excluindo `node_modules` e imagens).

---

## 1. Sumário Executivo

O sistema encontra-se em estado **NÃO APTO PARA PRODUÇÃO** devido a vulnerabilidades críticas de segurança, falhas graves de integridade financeira, rotas quebradas entre Frontend/PWA e Backend, e ausência completa de infraestrutura PWA no aplicativo do garçom.

### Classificação de Achados por Severidade

| Severidade | Quantidade | Principais Impactos |
|---|---:|---|
| **CRÍTICO (P0)** | **16** | Exposição total do banco via RLS `USING (true)`, vazamento de hashes de senha na API e senhas em texto plano em logs, DOM XSS em impressão automática com roubo de JWT, cobrança duplicada de pedidos históricos no fechamento de mesa, `.env.supabase` versionado no Git, fallback hardcoded de `JWT_SECRET`, rotas essenciais em erro 404/500. |
| **ALTO (P1)** | **21** | Escalação de privilégio (`gerente` → `admin`), falta de RBAC no financeiro/pedidos, bypass de validação de pagamento com `NaN`, adicionais não somados no `valor_total` do banco, Socket.IO sem autenticação, `dotenv` carregando projeto Supabase errado, PWA completamente inexistente no `garcom-app`, troca de senha silenciosamente ignorada no `Perfil.js`. |
| **MÉDIO (P2)** | **24** | Mass Assignment em rotas de mesas/produtos, dados mockados em `Relatorios.js`, bugs de fuso horário UTC-3 em datas financeiras, triggers SQL quebrados no `DELETE`, `loading` omitido no `AuthContext` quebrando hard refresh, `DetalhePedido.js` órfã fora do roteador, dupla baixa de contas a pagar/receber. |
| **BAIXO / DÍVIDA TÉCNICA (P3)** | **18** | Código morto extenso (models Mongoose, `SupabaseAuthContext`, `PedidosRealtime`, `ImagemUpload`, `supabaseStorage`), dependências não usadas (`socket.io-client`, `@supabase/supabase-js` no front), `react-scripts` descontinuado, HTML inválido em componentes MUI, asset ausente (`brownie_sorvete.png`). |

---

## 2. Top Brechas de Segurança (Análise Defensiva)

> [!CAUTION]
> As vulnerabilidades listadas nesta seção permitem comprometimento completo de contas, exfiltração ou adulteração de dados financeiros e execução arbitrária de código no navegador. Devem ser corrigidas antes de qualquer exposição em rede.

### [SEC-01] CRÍTICO — Políticas RLS `USING (true) WITH CHECK (true)` expõem `usuarios` e todas as 6 tabelas financeiras à chave pública `anon`
- **Localização:**
  - `supabase/schema.sql` (L23–24: tabela `usuarios`)
  - `supabase/schema_financeiro.sql` (L19–20 `categorias_financeiras`, L38–39 `formas_pagamento`, L63–64 `caixa`, L84–85 `movimentacoes_caixa`, L108–109 `contas_pagar`, L133–134 `contas_receber`)
- **Mecanismo:** Apesar do nome da policy dizer `"Permitir todas operações via service role"`, não há cláusula `TO service_role`. No PostgreSQL/Supabase, omitir `TO` aplica a política a `PUBLIC` (incluindo a role `anon`). Como a `SUPABASE_ANON_KEY` fica exposta nos bundles frontend e em `.env.supabase`, qualquer cliente externo pode ler, inserir, alterar e apagar registros diretamente via PostgREST — inclusive ler todos os emails/hashes de senha e criar um administrador.
- **Correção:** Remover todas essas políticas abertas. A chave `service_role` usada no backend já ignora RLS nativamente (`BYPASSRLS`). Mantendo RLS ativado **sem políticas para `anon`/`authenticated`** nessas tabelas, o acesso direto do cliente é bloqueado por padrão (deny-by-default).

### [SEC-02] CRÍTICO — Exposição de arquivo de credenciais `.env.supabase` no Git e conflito entre 3 projetos Supabase
- **Localização:** `.gitignore` (L6–9), `.env.supabase` (L2–3), `.env` (L2, L5–8, L15), `backend/.env` (L2, L5–7, L14).
- **Mecanismo:** O `.gitignore` ignora `.env`, `.env.local`, `.env.*.local` e `*.env`, mas **não** casa com `.env.supabase`, que está rastreado no Git com URL e chave `anon` reais de um terceiro projeto Supabase. Além disso, o segredo `JWT_SECRET` nos arquivos `.env` possui baixa entropia (string curta e previsível).
- **Correção:** Adicionar `.env.*` (exceto `!.env.example`) ao `.gitignore`, remover `.env.supabase` do índice e histórico Git, rotacionar as chaves Supabase e gerar um `JWT_SECRET` criptograficamente aleatório de no mínimo 256 bits (`openssl rand -hex 32`).

### [SEC-03] CRÍTICO — Vazamento de senhas em texto plano em logs e hashes bcrypt na API
- **Localização:**
  - `backend/routes/usuarios.js` (L35): `console.log('Tentando login com:', req.body);` — registra a senha em texto plano no stdout em toda tentativa de login.
  - `backend/services/usuariosService.js` (L53): `console.log('Usuário encontrado:', data);` — registra o registro completo do usuário (incluindo o hash `senha`) no stdout.
  - `backend/services/usuariosService.js` (L13–21) + `backend/routes/usuarios.js` (L104–117): `GET /api/usuarios` executa `.select('*')` e devolve o campo `senha` (hash bcrypt) de todos os usuários para o cliente.
- **Correção:** Remover imediatamente os `console.log` com credenciais/objetos de usuário e usar projeção explícita no Supabase (`.select('id, nome, email, role, ativo, telefone, created_at, updated_at')`) em todas as consultas de leitura.

### [SEC-04] CRÍTICO — DOM XSS em `printReceipt.js` com disparo automático na Cozinha e roubo de JWT
- **Localização:** `frontend/src/utils/printReceipt.js` (L9–22, L53–188, L259–386, L475–660) + `frontend/src/pages/Cozinha.js` (L85, L159) + `frontend/src/services/api.js` (L11, L19).
- **Mecanismo:** `enviarIframePrint` cria um `<iframe>` same-origin sem atributo `sandbox` e escreve HTML bruto via `doc.write(htmlContent)`. Campos controláveis por entrada de usuário (`pedido.observacoes`, `item.observacoes`, `pedido.cliente.*`, `produto.nome`, `ad.nome`) são interpolados diretamente no HTML sem sanitização/escape. Como `Cozinha.js` dispara `imprimirCupomCozinha` automaticamente (`autoPrint`), qualquer texto malicioso inserido em uma observação executa JavaScript no contexto da origem principal, permitindo acesso imediato ao token em `localStorage.getItem('authToken')`.
- **Correção:** Criar função utilitária `escapeHtml(str)` e aplicá-la em **100%** das variáveis interpoladas no HTML do recibo; migrar autenticação de `localStorage` para cookies `HttpOnly; Secure; SameSite=Lax` (ou `Strict`).

### [SEC-05] CRÍTICO — Fallback hardcoded do `JWT_SECRET` (`'hamburgueria_secret'`)
- **Localização:**
  - `backend/services/usuariosService.js` (L135, L220)
  - `backend/routes/financeiro.js` (L15)
  - `backend/routes/pedidos.js` (L16)
  - `backend/routes/usuarios.js` (L16)
- **Mecanismo:** Caso a variável de ambiente `JWT_SECRET` não esteja carregada, a aplicação assina e valida tokens com a string literal pública `'hamburgueria_secret'`, permitindo forjar tokens de `admin`. Além disso, `jwt.verify` não restringe `algorithms: ['HS256']`.
- **Correção:** Falhar na inicialização do servidor (`throw new Error` / `process.exit(1)`) se `process.env.JWT_SECRET` estiver ausente ou curta (< 32 chars), centralizar a verificação JWT em um único middleware (`middleware/auth.js`) e fixar `{ algorithms: ['HS256'] }`.

### [SEC-06] ALTO — Escalação de privilégio (`gerente` → `admin`) e ausência de RBAC em rotas críticas
- **Localização:**
  - `backend/routes/usuarios.js` (L25–30, L143–161, L180–183, L207, L226–233): `gerente` pode criar usuário `admin`, promover a si mesmo para `admin`, trocar a senha de um `admin` sem `senhaAtual` e desativar `admin`.
  - `backend/routes/financeiro.js` (L102, L155, L190, L236, L263, L656): qualquer usuário autenticado (`garcom`, `cozinheiro`) pode abrir/fechar caixa, criar movimentações e consultar dashboard financeiro.
  - `backend/routes/pedidos.js` (10 de 11 rotas): sem qualquer restrição de role — qualquer usuário autenticado pode alterar status ou cancelar qualquer pedido.
  - Middlewares `verificarToken` locais em `financeiro.js`, `pedidos.js` e `usuarios.js`: **não verificam no banco se o usuário ainda está `ativo`**, permitindo que funcionários demitidos continuem operando por até 12h.
- **Correção:** Substituir todos os `verificarToken` duplicados pelo middleware único `middleware/auth.js` (corrigido para tratar `PGRST116` como 401), exigir `role === 'admin'` para gerenciar contas `admin` e definir matriz RBAC estrita em todas as rotas de `financeiro.js` e `pedidos.js`.

### [SEC-07] ALTO — Socket.IO totalmente sem autenticação e CORS aberto (`*`)
- **Localização:** `backend/server.js` (L24, L47–68).
- **Mecanismo:** `app.use(cors())` aceita qualquer origem; o servidor Socket.IO aceita conexões anônimas e retransmite (`io.emit`) eventos `novoPedido`, `atualizarStatusPedido` e `chamadoMesa` enviados por qualquer cliente (spoofing e DoS). Também não há `helmet`, limite de payload em `express.json()` nem `express-rate-limit` em `POST /api/usuarios/login`.
- **Correção:** Restringir CORS via whitelist de origens em variáveis de ambiente, exigir autenticação JWT no handshake do Socket.IO (`io.use(...)`), emitir eventos apenas a partir do servidor após persistência nas rotas REST, adicionar `helmet()`, `express.json({ limit: '100kb' })` e rate limiting no login.

### [SEC-08] ALTO — Adulteração de preços de adicionais, quantidades negativas e bypass `NaN` no fechamento de conta
- **Localização:**
  - `backend/routes/pedidos.js` (L156, L161–166, L265–273): `quantidade` não valida inteiro `> 0`; `adicionais[].preco` vem do cliente (`garcom-app/src/pages/NovoPedido.js` L147–157) sem validação server-side e aceita valores negativos.
  - `backend/routes/pedidos.js` (L440–447): em `POST /mesa/:mesaId/fechar-conta`, se `p.valor` não for numérico, `somaPagamentos` resulta em `NaN` e `Math.abs(NaN - valorTotal) > 0.02` avalia como `false`, burlando a validação de pagamento.
  - `backend/routes/financeiro.js` (L157, L192, L265, L345, L375, L518, L549): aceita valores negativos/inválidos em caixa, movimentações e contas.
- **Correção:** Validar todos os valores monetários com `Number.isFinite(v) && v > 0` (ou `>= 0` para abertura), validar `Number.isInteger(qtd) && qtd > 0` e tabelar/validar adicionais no banco de dados (nunca confiar em preços vindos do cliente).

### [SEC-09] MÉDIO — Mass Assignment, vazamento de erros internos e função RPC perigosa
- **Localização:**
  - `backend/services/mesasService.js` (L60–82) e `backend/services/produtosService.js` (L51–73): repassam `req.body` inteiro para `.insert()` / `.update()`.
  - Todas as rotas (`backend/routes/*.js`): retornam `error: error.message` nos HTTP 500, expondo estrutura de tabelas/colunas PostgREST.
  - `backend/scripts/setupDatabase.js` (L10–116): chama RPC `execute_sql` no Supabase. Se essa função existir no banco acessível a `anon`/`authenticated`, representa execução arbitrária de SQL.
  - `backend/services/usuariosService.js` (L115–118): enumeração de usuários (retorna erro diferente para conta inativa antes de validar senha).
- **Correção:** Fazer whitelist explícita de campos nos DTOs (ex: com `zod`/`joi`), remover `error.message` de respostas HTTP 500 em produção, remover a RPC `execute_sql` do Supabase caso exista e padronizar mensagens de falha de autenticação.

---

## 3. Auditoria de Fluxo End-to-End (Frontend ↔ Backend ↔ Garçom App ↔ Supabase)

O cruzamento completo de todas as chamadas de API dos clientes com os endpoints do backend e o schema SQL revelou **falhas estruturais que quebram os fluxos principais de ponta a ponta**:

### 3.1 Matriz de Quebras de Contrato (Rotas Inexistentes ou Quebradas)

| Origem (Cliente) | Chamada Realizada | Status no Backend | Resultado Real em Produção |
|---|---|---|---|
| `frontend/src/pages/Pedidos.js` (L41–49) | `GET /api/pedidos/status/:status` | **ROTA INEXISTENTE** | **HTTP 404** — Todas as abas de filtro de status na tela de Pedidos falham. |
| `frontend/src/pages/Usuarios.js` (L152) | `PATCH /api/usuarios/:id/status` | **ROTA INEXISTENTE** | **HTTP 404** — Alternar usuário ativo/inativo falha sempre. |
| `frontend/src/pages/Pedidos.js` (L82) | `PATCH /api/pedidos/:id/cancelar` | Chama `pedidosService.atualizar()` (**inexistente**) | **HTTP 500** — Cancelar pedido pela listagem quebra o servidor. |
| `frontend/src/pages/Produtos.js` (L102, L117) | `PUT /api/produtos/:id` e `PATCH /api/produtos/:id/disponibilidade` | Grava `updatedAt = Date.now()` (coluna inexistente; BD usa `updated_at`) | **HTTP 500** — Editar produto ou mudar disponibilidade quebra sempre. |
| `frontend/src/pages/Pedidos.js` (L199) e `DetalheMesa.js` (L496) | Navegação para `/pedidos/:id` | `DetalhePedido.js` **não registrada** em `frontend/src/App.js` | **Tela em branco** ao clicar em "Ver Detalhes" de qualquer pedido. |
| `garcom-app/src/pages/Perfil.js` (L63) | `PUT /api/usuarios/:id` enviando `{ nome, email, senha }` | `routes/usuarios.js` (L172–186) **ignora `senha`** no `PUT` | **Falha silenciosa** — Retorna `200 OK`, mas a senha do garçom **não é alterada** (e `AuthContext` não atualiza o nome na tela). |
| `garcom-app/src/pages/NovoPedido.js` (L52) | `GET /api/produtos?disponivel=true` | `produtosService.obterTodos()` **ignora `filtro`** | Produtos indisponíveis continuam sendo exibidos e vendidos no app do garçom. |
| `backend/routes/pedidos.js` (L219–387) | `PATCH /:id/pagamento`, `POST /:id/itens`, `DELETE /:id/itens/:itemId`, `GET /mesa/:mesaId/conta` | Mistura API Mongoose com métodos inexistentes em `pedidosService` | **5 rotas mortas / HTTP 500** no backend. |

### 3.2 Fluxo Financeiro e de Pedidos (BUGS CRÍTICOS DE DINHEIRO)

1. **Cobrança duplicada de pedidos históricos no fechamento de mesa (`backend/routes/pedidos.js` L414–421, L478):**
   - `POST /api/pedidos/mesa/:mesaId/fechar-conta` busca todos os pedidos da mesa onde `status != 'cancelado'`.
   - Ao encerrar a conta, altera o status desses pedidos para `'entregue'`.
   - Como `'entregue'` continua sendo diferente de `'cancelado'`, **quando a próxima família sentar na mesma mesa e fechar a conta, todos os pedidos já pagos anteriormente serão somados e cobrados de novo**, além de duplicar entradas no caixa.
   - *Correção:* Adicionar status `'pago'`/`'finalizado'` (ou flag `pago boolean default false` + `fechamento_id`) e filtrar estritamente pedidos não pagos da sessão atual da mesa.
2. **Divergência entre Cupom Impresso e Caixa nos Adicionais (`supabase/schema.sql` L190–202 vs `backend/routes/pedidos.js` L180–186 vs `printReceipt.js` L229):**
   - `routes/pedidos.js` calcula `valorTotal` com adicionais, mas **descarta** esse valor antes de salvar em `pedidosService.criar()`.
   - O trigger SQL `update_pedido_valor_total()` calcula apenas `SUM(quantidade * preco_unitario)` e **ignora completamente a coluna `adicionais` (`jsonb`)**.
   - Resultado: o cupom impresso cobra os adicionais, mas `pedidos.valor_total` e o fechamento de conta no caixa **não cobram os adicionais** (e `DetalheMesa.js` L477 também omite adicionais na tela).
3. **Triggers SQL quebrados em operações `DELETE`:**
   - `supabase/schema.sql` (L190–208): `update_pedido_valor_total()` usa `NEW.pedido_id`, que é `NULL` em `DELETE` — remover um item nunca recalcula `valor_total`, e se todos os itens forem removidos, `SUM()` retorna `NULL` violando `NOT NULL`.
   - `supabase/schema_financeiro.sql` (L167–190): `update_caixa_valor_sistema()` usa `NEW.caixa_id` em vez de `COALESCE(NEW.caixa_id, OLD.caixa_id)` — excluir uma movimentação nunca recalcula o saldo do caixa.
4. **Dupla baixa de Contas a Pagar / Contas a Receber (`backend/routes/financeiro.js` L399–439, L573–613):**
   - `PATCH /contas-pagar/:id/pagar` e `PATCH /contas-receber/:id/receber` não verificam se a conta já está `pago`/`recebido`/`cancelado`. Chamar duas vezes lança movimentações duplicadas no caixa.
5. **Bug de Fuso Horário UTC-3 (`backend/routes/financeiro.js` L658; `frontend/src/pages/Financeiro.js` L319, L535, L611; `Relatorios.js` L147):**
   - `new Date().toISOString().split('T')[0]` vira o dia às **21:00 no horário de Brasília**, zerando o faturamento do dia no meio do expediente noturno da hamburgueria.
   - No frontend, `new Date("YYYY-MM-DD")` é interpretado como UTC 00:00, exibindo e salvando datas de vencimento com **1 dia a menos** ao editar contas.

### 3.3 Fluxo de Ambiente (`.env`) e Inicialização

- `package.json` (L7–8) executa `node backend/server.js` a partir de `f:\hamburgueria\`.
- `backend/server.js` (L8) e `backend/config/supabase.js` (L2) chamam `dotenv.config()` sem `path`, carregando `f:\hamburgueria\.env` (Projeto Supabase A, `PORT=5000`, e `SUPABASE_SERVICE_KEY` contendo na verdade uma chave `anon`!) e **ignorando `backend/.env`** (Projeto Supabase B, `PORT=3333`, com a `service_role` real).
- `backend/server.js` (L71) faz hardcode `const PORT = 3333`, ignorando `process.env.PORT`.
- `frontend/src/services/api.js` (L4) e `garcom-app/src/services/api.js` (L4) fazem hardcode `baseURL: 'http://localhost:3333'`, ignorando `REACT_APP_API_URL` dos respectivos `.env` e impedindo acesso via rede local por celulares/tablets dos garçons.

### 3.4 Fluxo de Autenticação, Sessão e Cargos (`role` vs `cargo`)

- **Hard Refresh expulsa usuário logado:** Tanto `frontend/src/contexts/AuthContext.js` (L87–93) quanto `garcom-app/src/contexts/AuthContext.js` (L67–72) **não exportam `loading`**, mas ambos os `App.js` desestruturam `loading`. Em todo F5, `ProtectedRoute` redireciona para `/login` antes da verificação do token concluir.
- **Interceptor 401 recarrega a tela de Login:** `api.js` (L34–40 em ambos os apps) executa `window.location.href = '/login'` para qualquer 401 — inclusive falha de credencial no próprio login (só não dispara hoje porque o backend retorna incorretamente **HTTP 500** no login inválido!) e bloqueia `/cardapio` público caso `/api/produtos` exija token.
- **Inconsistência `role` vs `cargo`:** O banco `usuarios` tem duas colunas (`role` e `cargo`), o backend retorna `role`, mas `SupabaseAuthContext.js`, `PedidosRealtime.js` e as RLS policies do `schema.sql` checam `cargo` (e `auth.uid()`, incompatível com JWT customizado). No frontend, `Usuarios.js` e `DetalhePedido.js` só checam `role`.

### 3.5 Fluxo de Comunicação em Tempo Real (Inexistente na Prática)

- O backend instancia `socket.io` (`server.js:15–68`), mas **nenhuma rota REST emite eventos** no Socket.IO.
- Frontend e Garçom App têm `socket.io-client` no `package.json`, mas **nunca importam ou conectam** ao servidor.
- `garcom-app/src/components/PedidosRealtime.js` usa Supabase Realtime, mas é **código morto** e quebraria com `TypeError` se montado (usa `useSupabaseAuth()` inexistente na árvore ativa).
- Na prática, tudo funciona por polling (`15s` na Cozinha baixando **todos os pedidos históricos**, `30s` em Mesas/DetalheMesa, `5min` no Dashboard).

---

## 4. Auditoria Específica de PWA (`garcom-app/`)

**Veredito:** O `garcom-app` **NÃO é um PWA funcional nem instalável** em dispositivos móveis (Android/iOS).

| Requisito PWA | Status | Evidência e Diagnóstico |
|---|---|---|
| **Web App Manifest (`manifest.json`)** | **AUSENTE** | `garcom-app/public/index.html` (L13) referencia `%PUBLIC_URL%/manifest.json`, mas o arquivo não existe em `public/` (HTTP 404). |
| **Service Worker (`service-worker.js`)** | **AUSENTE** | Nenhum Service Worker no projeto; `garcom-app/src/index.js` não registra SW. |
| **Ícones PWA (`192x192`, `512x512`, `maskable`, `favicon`)** | **AUSENTES** | `public/index.html` (L5, L12) aponta para `favicon.ico` e `logo192.png` inexistentes (HTTP 404). |
| **Meta Tags Mobile / iOS / Theme** | **INCOMPLETO** | `theme-color` (`#f57c00` em `index.html:7`) diverge do tema MUI (`#FF5722` em `index.js:12`). Faltam `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-mobile-web-app-title` e `viewport-fit=cover`. |
| **Funcionamento Offline / Resiliência** | **INEXISTENTE** | Sem cache de assets (App Shell), sem fila offline para pedidos e dependência externa de Google Fonts sem fallback local. |
| **Acesso Mobile em Rede Local / HTTPS** | **QUEBRADO** | `garcom-app/src/services/api.js` (L4) fixa `http://localhost:3333` — em um tablet/celular do garçom, `localhost` aponta para o próprio celular, impossibilitando comunicação com o backend; além disso, Service Workers exigem **HTTPS** fora de `localhost`. |

---

## 5. Auditoria Detalhada Arquivo por Arquivo

### 5.1 Raiz e Banco de Dados (`supabase/`)

| Arquivo | Linhas | Severidade | Achados |
|---|---:|---|---|
| `.gitignore` | 6–9 | **CRÍTICO** | Não ignora `.env.supabase` (arquivo com credenciais rastreado no Git). |
| `.env` / `backend/.env` / `.env.supabase` | todas | **CRÍTICO** | 3 projetos Supabase diferentes configurados; raiz `.env` coloca chave `anon` em `SUPABASE_SERVICE_KEY`; `JWT_SECRET` fraco. |
| `package.json` | 7–8, 12 | **MÉDIO** | `start`/`dev` rodam da raiz fazendo `dotenv` ler o `.env` errado; script `migrate` depende de `mongoose` (ausente no `package.json` raiz). |
| `README.md` | 25, 47–63 | **BAIXO** | Documentação desatualizada: cita MongoDB, porta `5000` (código usa `3333`) e instrui `cd backend && npm start` (não existe `backend/package.json`). |
| `supabase/schema.sql` | 23–24 | **CRÍTICO** | RLS `FOR ALL USING (true) WITH CHECK (true)` em `usuarios` sem `TO service_role` (expõe toda a tabela à role `anon`). |
| `supabase/schema.sql` | 48–187 | **ALTO** | Demais policies RLS usam `auth.uid()` e `cargo`, incompatíveis com a autenticação JWT própria do backend (comentário L4 diz que não usa `auth.users`). |
| `supabase/schema.sql` | 190–208 | **ALTO** | Trigger `update_pedido_valor_total` ignora `adicionais` (`jsonb`), quebra em `DELETE` (`NEW.pedido_id` é `NULL`) e falta `COALESCE(..., 0)`. |
| `supabase/schema.sql` | 211–226 | **MÉDIO** | Trigger `generate_pedido_codigo` tem race condition (`count(*) + 1`), colide com `UNIQUE` se houver exclusão no mesmo dia e sobrescreve código gerado pelo backend. |
| `supabase/schema.sql` | 269–278 | **ALTO** | Admin padrão hardcoded (`admin@hamburgueria.com` / `admin123`) no script de schema. |
| `supabase/schema_financeiro.sql` | 19–134 | **CRÍTICO** | Todas as 6 tabelas financeiras com RLS `FOR ALL USING (TRUE) WITH CHECK (TRUE)` abertas à role `anon`. |
| `supabase/schema_financeiro.sql` | 167–190 | **ALTO** | Trigger `update_caixa_valor_sistema` usa `NEW.caixa_id` em `DELETE` — excluir movimentação não atualiza `caixa.valor_sistema`. |
| `supabase/schema_financeiro.sql` | 195–224 | **BAIXO** | `ON CONFLICT DO NOTHING` ineficaz por ausência de constraint `UNIQUE` em `nome` (re-executar duplica registros). |
| `supabase/seed_produtos.sql` | 15, 17 | **BAIXO** | Referencia `/images/brownie_sorvete.png` (arquivo inexistente em `frontend/public/images/`); `ON CONFLICT DO NOTHING` ineficaz (duplica produtos ao re-executar). |
| `supabase/migration.js` | 11, 55–76 | **MÉDIO** | Script legado quebrado: usa `mongoose` ausente na raiz, envia hash bcrypt como senha em `auth.admin.createUser` e omite `email`/`senha`/`role` ao inserir em `usuarios`. |

---

### 5.2 Backend (`backend/`)

| Arquivo | Linhas | Severidade | Achados |
|---|---:|---|---|
| `backend/server.js` | 8, 10, 17, 24–25, 47–68, 71 | **ALTO** | `dotenv.config()` sem `path` absoluto; `supabase` importado e não usado; CORS aberto (`*`); sem `helmet`/rate-limit/body-limit; Socket.IO sem autenticação com broadcast cego e origens hardcoded; `PORT = 3333` hardcoded; sem error handler global. |
| `backend/config/supabase.js` | 2, 7, 17 | **ALTO** | `dotenv.config()` dependente de CWD; fallback silencioso de `SUPABASE_SERVICE_KEY` para `REACT_APP_SUPABASE_ANON_KEY`; falta `{ auth: { persistSession: false, autoRefreshToken: false } }`. |
| `backend/middleware/auth.js` | 12, 26–31, 38, 43–47, 51–55, 60 | **MÉDIO** | `obterPorId` usa `.single()` que lança `PGRST116` → `if (!usuario)` inalcançável (retorna 500 em vez de 401); expõe `roleAtual`/`rolesPermitidos` no 403 e `error.message` no 500; formato `req.usuario` diverge dos middlewares locais. |
| `backend/models/{Mesa,Pedido,Produto,Usuario}.js` | todas | **BAIXO** | Código morto completo (models Mongoose/MongoDB legados sem uso; `mongoose` não está instalado). |
| `backend/services/mesasService.js` | 26–55, 60–82, 87–112, 117–125 | **ALTO** | Mass Assignment em `criar`/`atualizar`; `atualizarStatus` não limpa `garcom_id` ao liberar mesa, tem race condition (TOCTOU) na L100 e só grava `tempo_ocupacao_fim` se status anterior for `'ocupada'` (ignora `'em_atendimento'`); `.single()` quebra 404; `obterPorNumero` morto. |
| `backend/services/pedidosService.js` | 10, 35–56, 87, 139–174, 193–244 | **CRÍTICO** | `obterTodos()` e `obterPorMesa()` ignoram parâmetro `filtro`; `criar()` descarta `valor_total` e `tipo`, persiste `adicionais` sem validar preços e não é transacional (deixa pedido órfão sem itens se 2º insert falhar); faltam métodos `atualizar`, `obterProduto`, `obterMesa`, `obterPedidosAtivosPorMesa` chamados pelas rotas; 6 métodos são código morto. |
| `backend/services/produtosService.js` | 10, 37–46, 51–73 | **ALTO** | `obterTodos()` ignora `filtro` (`?disponivel=true`, `?categoria`, `?destaque`); Mass Assignment em `criar`/`atualizar`; `.single()` quebra 404. |
| `backend/services/usuariosService.js` | 13–21, 53, 60–95, 115–118, 135, 158–220 | **CRÍTICO** | `obterTodos()` retorna hash `senha` e ignora `filtro`; `obterPorEmail()` loga hash `senha`; fallback `JWT_SECRET = 'hamburgueria_secret'`; enumeração de contas no login; `jwt.verify` sem `algorithms`; `desativar()` lança `TypeError` se ID não existe. |
| `backend/routes/financeiro.js` | 7–21, 102–788 | **CRÍTICO** | `verificarToken` local não checa `ativo`, usa fallback `'hamburgueria_secret'` e retorna 400; sem RBAC em abrir/fechar caixa, movimentações e dashboard; aceita valores negativos; race condition ao abrir caixa; dupla baixa em `pagar`/`receber`; fuso horário UTC-3 no dashboard; permite alterar/excluir contas já pagas; `null\n` nas observações; erros do Supabase silenciados no dashboard/fluxo; vaza `error.message`. |
| `backend/routes/mesas.js` | 42–99 | **MÉDIO** | Mass Assignment em `POST`/`PUT`; `PATCH /:id/status` sem whitelist de status e aceita `garcomId` arbitrário; `GET /:id` retorna 500 em vez de 404; vaza `error.message`. |
| `backend/routes/pedidos.js` | 8–22, 55–58, 90–195, 219–387, 390–525 | **CRÍTICO** | `verificarToken` local sem RBAC e sem checar `ativo`; **5 rotas quebradas** (métodos inexistentes/Mongoose); **fechar-conta recobra pedidos históricos** (`.neq('status', 'cancelado')` + update para `'entregue'`); bypass `NaN` na soma de pagamentos; `quantidade` e `adicional.preco` aceitam negativos; marca mesa como `ocupada` antes de validar itens; fecha conta mesmo sem caixa aberto; vaza `error.message`. |
| `backend/routes/produtos.js` | 11–18, 49–103 | **CRÍTICO** | `PUT /:id` (L76) e `PATCH /:id/disponibilidade` (L102) quebram com 500 por enviar `updatedAt = Date.now()` (coluna inexistente); Mass Assignment em `POST`/`PUT`; filtros ignorados; vaza `error.message`. |
| `backend/routes/usuarios.js` | 8–35, 57, 62–83, 104–117, 143–233 | **CRÍTICO** | L35 loga senha em texto plano; `GET /` expõe hashes de senha; escalação `gerente` → `admin` em `POST`/`PUT`/`PATCH senha`/`DELETE`; login retorna 500 em credencial errada e não tem rate limit; `verificar-token` não checa `ativo`; `PATCH /:id/senha` aceita `novaSenha` vazia; vaza `error.message`. |
| `backend/scripts/*.js` | todas | **ALTO** | Senhas fracas hardcoded (`admin123`, `garcom123`) em `createAdmin.js` e `updatePasswords.js`; mesmo `salt` reutilizado; `setupDatabase.js` usa RPC `execute_sql` com schema divergente do `supabase/schema.sql`; `path: '../.env'` dependente de CWD. |

---

### 5.3 Frontend Web (`frontend/`)

| Arquivo | Linhas | Severidade | Achados |
|---|---:|---|---|
| `frontend/package.json` | 11–12, 17, 19, 22 | **MÉDIO** | `react-scripts` 5.0.1 descontinuado; `axios` 1.4.0 desatualizado; `@supabase/supabase-js` e `socket.io-client` sem uso real; script `start` usa `set PORT=3000 &&` (quebra fora do CMD). |
| `frontend/.env` | 1–3 | **MÉDIO** | Credenciais Supabase no workspace; `REACT_APP_API_URL` ignorada pelo código; HTTP sem TLS. |
| `frontend/public/index.html` | 5, 12–17 | **BAIXO** | Referências 404 para `favicon.ico`, `logo192.png`, `manifest.json`; sem CSP. |
| `frontend/src/index.js` | 30–40 | **BAIXO** | Sem `ErrorBoundary` global. |
| `frontend/src/App.js` | 6–18, 25–29, 35–99 | **CRÍTICO** | `loading` de `useAuth()` sempre `undefined` (quebra hard refresh); `DetalhePedido` não registrada (`/pedidos/:id` tela em branco); falta rota fallback 404; diversas rotas sem `allowedRoles`. |
| `frontend/src/services/api.js` | 4, 10–14, 19, 34–40 | **CRÍTICO** | `baseURL` hardcoded (`http://localhost:3333`); JWT em `localStorage`; interceptor 401 redireciona incondicionalmente para `/login` (quebra login e `/cardapio`); sem `timeout`; remove chave `'user'` inexistente. |
| `frontend/src/contexts/AuthContext.js` | 13, 17–19, 23, 34, 40, 57, 78, 87–93 | **CRÍTICO** | Não exporta `loading`; recria `createClient` do Supabase a cada render (memory leak / crash sem env); seta header como `null` em vez de `delete`; `value` sem `useMemo`; logout apenas client-side. |
| `frontend/src/components/Header.js` | 45–50, 133 | **BAIXO** | Menu mobile não fecha ao clicar em Logout; checa `cargo \|\| role` (enquanto outras telas só checam `role`). |
| `frontend/src/components/ProtectedRoute.js` | 5–21 | **MÉDIO** | Não aguarda `loading`; `<Navigate>` sem `replace`; RBAC apenas client-side. |
| `frontend/src/utils/printReceipt.js` | 9–33, 41–660 | **CRÍTICO** | **DOM XSS crítico** (`doc.write` sem escape em iframe same-origin); race condition ao remover iframe em 1s; crash se `pedido.itens` for nulo; agrupamento incorreto de adicionais na conta da mesa; `R$ NaN`, `"Invalid Date"`, `"undefined - undefined"`. |
| `frontend/src/pages/Login.js` | 29–33, 72–84 | **MÉDIO** | Conflito com interceptor 401 recarregando a página; campo email sem `type="email"`. |
| `frontend/src/pages/Dashboard.js` | 25, 38, 40, 64–70, 133, 145–157 | **ALTO** | `stats.faturamentoHoje.toFixed(2)` crasha se vier string do Postgres; polling de 5min seta `loading=true` escondendo a tela; seções "Pedidos Recentes" e "Mesas Ativas" com `"Implementação pendente."`; chama endpoint financeiro sem restrição de cargo na rota `/`. |
| `frontend/src/pages/Mesas.js` | 4, 10, 76–78, 95–96, 135, 237–245 | **MÉDIO** | Cards "Aguardando Atendimento" têm `cursor: pointer` sem `onClick`; aceita mesa com número/capacidade `<= 0`; `currentUser.id` sem `?.`; `fetchMesas()` sem `await` antes de `navigate`. |
| `frontend/src/pages/DetalheMesa.js` | 49–57, 118–122, 141–146, 191–200, 298, 476–496, 547–554 | **ALTO** | Navega para `/pedidos/:id` (inexistente); crashes potenciais em `pagamentos.map`, `valor.toFixed(2)`, `formaObj.nome`, `item.produto.nome`; `parseFloat` sem `\|\| 0` (`NaN`); UI ignora `adicionais` divergindo do cupom; polling altera total com modal de pagamento aberto; `<Box>` dentro de `<Typography>`; `setTimeout` sem cleanup. |
| `frontend/src/pages/Pedidos.js` | 22, 25–32, 41–49, 82, 184, 199, 204–244 | **CRÍTICO** | Chama 5 endpoints inexistentes `/api/pedidos/status/:status` (404); chama `/cancelar` (500); navega para `/pedidos/:id` (inexistente); qualquer cargo vê botões de ação; `parseFloat` sem `\|\| 0`. |
| `frontend/src/pages/DetalhePedido.js` | 33–40, 63, 138–148, 235, 362–397 | **ALTO** | Página órfã não roteada; checa apenas `role` (sem `cargo`); `pedido.mesa.numero` crasha em pedidos online/delivery; `itens`/`produto.nome` sem `?.`; `parseFloat` sem `\|\| 0`. |
| `frontend/src/pages/NovoPedido.js` | 40–42, 83, 89, 107, 114–148, 248–249, 404, 439–448, 504 | **ALTO** | `produto.descricao.toLowerCase()` crasha se `descricao` for `null`; sem proteção contra double-submit (cria pedidos duplicados); erro ao atualizar mesa induz reenvio duplicado; `NaN` sem `parseFloat \|\| 0`. |
| `frontend/src/pages/Cozinha.js` | 28–34, 44–48, 73–97, 112–134, 159, 182 | **CRÍTICO** | Auto-impressão aciona DOM XSS de `printReceipt.js` sem interação do usuário; side-effect dentro de `setImpressos(prev => ...)` duplica impressão em `StrictMode`; `localStorage` cresce sem limite; baixa **todos** os pedidos do banco a cada 15s; `NaN min`/tempo negativo. |
| `frontend/src/pages/Cardapio.js` | 38, 87, 149–150, 247, 323 | **MÉDIO** | `produto.descricao.toLowerCase()` crasha se `null`; `navigate(-1)` falha ao abrir via QR Code; `parseFloat` sem `\|\| 0`. |
| `frontend/src/pages/Produtos.js` | 58–61, 91–113, 117, 174, 219, 261–362 | **ALTO** | Sem `<form onSubmit>` (envia campos vazios e `preco: NaN`); `PUT` envia objeto completo com `created_at`/`updated_at`; `ingredientes.join` crasha se não for array; erro escondido atrás do `<Dialog>`; sem anti-double-submit; URL de imagem sem validação. |
| `frontend/src/pages/Financeiro.js` | 41, 92–112, 131–133, 158–159, 169–319, 529–615, 676–717, 759–973 | **ALTO** | Bug de timezone UTC-3 recua vencimento em 1 dia ao editar conta; `.toISOString()` crasha com data nula/inválida; duplo `fetchCaixa` no mount; sem validação de formulários nem anti-double-submit; cancelar edição deixa estado sujo em "Nova Conta"; `fluxoCaixa.resumo`/`movimentacoes` sem `?.`; erro de `fetchCaixa` silenciado. |
| `frontend/src/pages/Relatorios.js` | 35, 41, 60–68, 88–113, 147–150, 305 | **ALTO** | **Dados falsos/mockados** em vendas por categoria, produtos mais vendidos e desempenho de garçons; divisão por zero exibe `NaN%`; `dataFim` exclui último dia; loop `while` vulnerável a `Invalid Date`; timezone UTC-3; baixa todos os pedidos sem filtro. |
| `frontend/src/pages/Usuarios.js` | 31, 62–71, 108–135, 152, 197–275, 341–369 | **CRÍTICO** | Chama `PATCH /api/usuarios/:id/status` (404); usa apenas `role` (sem `cargo`); admin pode se desativar; erros escondidos atrás do `<Dialog>`; sem `<form onSubmit>` nem anti-double-submit; divergência de permissão (`gerente`) com `App.js`. |

---

### 5.4 Garçom App / PWA (`garcom-app/`)

| Arquivo | Linhas | Severidade | Achados |
|---|---:|---|---|
| `garcom-app/package.json` | 5, 7, 19–20, 25–26 | **MÉDIO** | `set PORT=3001 &&` só funciona no CMD; `@supabase/supabase-js` e `socket.io-client` sem uso no fluxo ativo; `react-scripts` 5.0.1 e `axios` 1.4.0 desatualizados. |
| `garcom-app/.env` | 1–3 | **MÉDIO** | Credenciais Supabase no workspace; `REACT_APP_API_URL` ignorada pelo código. |
| `garcom-app/public/index.html` | 5–17 | **ALTO** | Sem `manifest.json`, `favicon.ico`, `logo192.png` (404); `theme-color` divergente; sem meta tags PWA/iOS. |
| `garcom-app/src/index.js` | 1–50 | **ALTO** | Nenhum Service Worker registrado. |
| `garcom-app/src/App.js` | 18–26, 36, 60 | **MÉDIO** | `loading` de `useAuth()` sempre `undefined` (spinner é código morto); rota `/mesas` não existe (funciona por acidente via wildcard `*`). |
| `garcom-app/src/services/api.js` | 4, 11–28, 34–40 | **CRÍTICO** | `baseURL: 'http://localhost:3333'` hardcoded em HTTP (inviável em celulares reais); JWT em `localStorage`; interceptor 401 recarrega página de Login. |
| `garcom-app/src/contexts/AuthContext.js` | 17–26, 39, 67–72 | **ALTO** | Não valida token no backend no boot; `JSON.parse` sem `try/catch` (crash com storage corrompido); não expõe `loading` nem `updateUser`. |
| `garcom-app/src/contexts/SupabaseAuthContext.js` | 16, 24–32, 48–54, 71–89 | **MÉDIO** | **Código morto** com múltiplos bugs fatais se ativado (`useNavigate` fora de `<Router>`, stale closure, race condition, injeta token Supabase em `x-auth-token` do Express, `signIn` com retorno errado). |
| `garcom-app/src/services/supabase.js` | 8–13, 32–97 | **MÉDIO** | **Código morto**: acesso direto às tabelas via `anon` key; `.select('*, itens(*)')` divergente de `itens_pedido`; `.update()` sem `.select()` retorna `null`; crash se env vars faltarem. |
| `garcom-app/src/services/supabaseStorage.js` | 20–37, 63–71 | **MÉDIO** | **Código morto**: chama `listBuckets`/`createBucket` no client com chave `anon`; sem sanitização de extensão/nome de arquivo. |
| `garcom-app/src/components/ImagemUpload.js` | 10, 20–34, 52–61, 82–121 | **BAIXO** | **Código morto**: validação de upload apenas client-side; preview não reverte em erro; classes CSS inexistentes. |
| `garcom-app/src/components/PedidosRealtime.js` | 13, 24, 44–87, 113–156 | **MÉDIO** | **Código morto**: crash se montado (`useSupabaseAuth` fora do provider); channel leak (usa `unsubscribe` em vez de `removeChannel`); realtime sobrescreve e apaga `itens_pedido`; `valor_total.toFixed(2)` sem `parseFloat`; classes CSS inexistentes. |
| `garcom-app/src/components/Header.js` | 5, 8, 74 | **BAIXO** | `currentUser.nome.charAt(0)` sem `?.` (crash se `nome` nulo); imports não usados. |
| `garcom-app/src/components/ProtectedRoute.js` | 10 | **BAIXO** | `<Navigate>` sem `replace`; não verifica `role` nem `loading`. |
| `garcom-app/src/pages/Login.js` | 34 | **BAIXO** | `navigate('/mesas')` aponta para rota inexistente (cai no wildcard). |
| `garcom-app/src/pages/Mesas.js` | 31–33, 63–70, 101, 159, 197–205, 221 | **MÉDIO** | Cards "Aguardando Atendimento" sem `onClick`; `fetchMesas()` sem `await` antes de `navigate`; `currentUser.id` sem `?.`; usa `chamandoGarcom` (coluna inexistente no schema SQL); polling sem `AbortController`. |
| `garcom-app/src/pages/DetalheMesa.js` | 31–44, 55–72, 140, 278–293, 316–337 | **ALTO** | Modal "Liberar Mesa" inacessível (sem botão na UI); garçom não consegue marcar pedido `pronto` como `entregue`; `pedido.itens.map` e `item.produto.nome` sem `?.`; `parseFloat` sem `\|\| 0`; `<Box>` dentro de `<Typography>`. |
| `garcom-app/src/pages/NovoPedido.js` | 58, 128, 147–166, 207, 241, 274, 339, 354–378 | **CRÍTICO** | `produto.preco.toFixed(2)` sem `parseFloat` (crasha se Postgres retornar `numeric` como string); adicionais com preço hardcoded no cliente (risco de price tampering); `PATCH /mesas/:id/status` não envia `garcomId`; `mesa.status` e `categoria.charAt(0)` sem `?.`; HTML inválido em `<List>`/`<ListItemText>`. |
| `garcom-app/src/pages/Perfil.js` | 43, 59–74 | **ALTO** | Envia `senha` no `PUT /api/usuarios/:id` (ignorado pelo backend — senha não muda); atualiza `localStorage` sem atualizar `AuthContext` (UI fica desatualizada); `JSON.parse` sem `try/catch`; sem senha atual nem política de força. |

---

## 6. Plano de Remediação Priorizado

### Fase P0 — Emergência de Segurança e Integridade Financeira (Fazer Imediatamente)
1. **Banco/RLS:** Remover políticas `USING (true) WITH CHECK (true)` de `usuarios` e das 6 tabelas financeiras no Supabase.
2. **Credenciais:** Remover `.env.supabase` do Git, atualizar `.gitignore` para `.env.*`, unificar os `.env` em um único projeto Supabase, corrigir `dotenv.config({ path: path.resolve(__dirname, '.env') })` no backend e rotacionar chaves + `JWT_SECRET` forte (sem fallback hardcoded).
3. **Logs e Senhas:** Remover `console.log(req.body)` em `routes/usuarios.js:35` e `console.log(data)` em `usuariosService.js:53`; remover coluna `senha` da projeção de `usuariosService.obterTodos()`.
4. **XSS:** Implementar `escapeHtml()` em todas as interpolações de `frontend/src/utils/printReceipt.js`.
5. **Fechamento de Conta:** Adicionar controle de pedido pago (`status = 'pago'` ou `pago = true`) para impedir recobrança de pedidos históricos em `POST /api/pedidos/mesa/:mesaId/fechar-conta`; corrigir bypass `NaN` e validação `valor > 0`; atualizar trigger `update_pedido_valor_total()` para somar `adicionais` e usar `COALESCE(NEW.pedido_id, OLD.pedido_id)` + `COALESCE(..., 0)`; corrigir `update_caixa_valor_sistema()` para `COALESCE(NEW.caixa_id, OLD.caixa_id)`.

### Fase P1 — Correção de Rotas Quebradas, RBAC e Fluxo E2E
6. **Backend Auth/RBAC:** Unificar toda autenticação no `middleware/auth.js` (tratando `PGRST116` como 401), impedir que `gerente` crie/altere/desative `admin`, aplicar RBAC em todas as rotas de `financeiro.js` e `pedidos.js`, adicionar `helmet`, CORS restrito e rate limiting no login.
7. **Corrigir Contratos Quebrados:**
   - Implementar `GET /api/pedidos/status/:status` (ou filtrar via query `?status=` no `pedidosService.obterTodos(filtro)`).
   - Implementar filtros em `produtosService.obterTodos(filtro)`, `pedidosService.obterPorMesa(mesaId, filtro)` e `usuariosService.obterTodos(filtro)`.
   - Remover `updatedAt = Date.now()` em `routes/produtos.js` (`PUT /:id` e `PATCH /:id/disponibilidade`).
   - Corrigir ou remover as 5 rotas Mongoose quebradas em `routes/pedidos.js` (especialmente `PATCH /:id/cancelar` chamando `pedidosService.cancelar`).
   - Implementar `PATCH /api/usuarios/:id/status` ou ajustar `Usuarios.js` para usar `PUT`/`DELETE`.
   - Ajustar `garcom-app/src/pages/Perfil.js` para chamar `PATCH /api/usuarios/:id/senha` quando houver alteração de senha e atualizar o `AuthContext`.
   - Registrar rota `/pedidos/:id` (`DetalhePedido`) em `frontend/src/App.js`.
8. **Frontend & Garçom App:** Exportar `loading` nos dois `AuthContext.js`; corrigir interceptor 401 em ambos `api.js` (ignorar `/login` e rotas públicas) e ler `process.env.REACT_APP_API_URL`; corrigir `produto.preco.toFixed(2)` com `parseFloat(...) || 0` em `garcom-app/src/pages/NovoPedido.js` e `Dashboard.js`; mover `imprimirCupomCozinha` para fora do state updater em `Cozinha.js`.

### Fase P2 — Consistência Financeira, Relatórios Reais e PWA Real
9. **Datas e Fuso Horário:** Corrigir cálculo de "hoje" para fuso `America/Sao_Paulo` no backend (`financeiro.js`) e evitar `new Date("YYYY-MM-DD")` no frontend (`Financeiro.js`, `Relatorios.js`).
10. **Dupla Baixa e Validações:** Bloquear nova baixa em contas já `pago`/`recebido`/`cancelado`; adicionar validação de formulários e estado `submitting` contra double-submit em `NovoPedido.js`, `Produtos.js`, `Financeiro.js` e `Usuarios.js`.
11. **Relatórios Reais:** Substituir os dados mockados em `frontend/src/pages/Relatorios.js` por agregações reais (idealmente em endpoints dedicados no backend).
12. **Transformar `garcom-app` em PWA Real:** Criar `public/manifest.json`, ícones `192x192` e `512x512` (incluindo `maskable`), registrar Service Worker com estratégia cache-first para App Shell, adicionar meta tags iOS/Android e configurar HTTPS + URL configurável da API na rede.

### Fase P3 — Limpeza Arquitetural e Tempo Real
13. **Remover Código Morto:** Deletar `backend/models/*` (Mongoose), `garcom-app/src/contexts/SupabaseAuthContext.js`, `garcom-app/src/services/supabase*.js`, `garcom-app/src/components/ImagemUpload.js` e `PedidosRealtime.js` (ou integrá-los de forma consistente), além de dependências não usadas.
14. **Tempo Real Seguro:** Autenticar Socket.IO via JWT no handshake e emitir eventos diretamente das rotas REST (`POST /pedidos`, `PATCH /pedidos/:id/status`, `PATCH /mesas/:id/status`), reduzindo o polling pesado (especialmente `Cozinha.js`).
