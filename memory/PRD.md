# Trade Winner - PRD (Product Requirements Document)

## Visão Geral
Trade Winner é uma plataforma de trading virtual com dashboard moderno para negociação de diversos tipos de ativos financeiros.

## Data de Criação
18 de Abril de 2026

## Arquitetura
- **Frontend**: React 19 + Tailwind CSS + Shadcn UI + Lightweight Charts
- **Backend**: FastAPI + Python
- **Banco de Dados**: Supabase (PostgreSQL)
- **API de Mercado**: Finnhub API
- **Autenticação**: JWT (JSON Web Tokens)

## User Personas
1. **Trader Iniciante**: Usuário que quer aprender sobre trading com saldo virtual
2. **Trader Experiente**: Usuário que simula estratégias antes de aplicar em conta real
3. **Day Trader**: Usuário focado em operações de curto prazo

## Core Requirements (Implementados ✅)

### Autenticação
- ✅ Cadastro com Nome, Usuário, CPF, Email, Senha
- ✅ Login com Email e Senha
- ✅ CPF e Email únicos por usuário
- ✅ Redirecionamento para cadastro quando credenciais não existem
- ✅ Sessão persistente com JWT (7 dias)

### Dashboard de Trading
- ✅ Menu superior com saldo, botões de depósito/saque, perfil
- ✅ Menu de categorias de ativos (5 categorias)
- ✅ 3 colunas: Lista de ativos | Gráfico | Painel de trading
- ✅ 50 ativos por categoria (250 ativos total)

### Categorias de Ativos
1. ✅ Forex (50 pares de moedas)
2. ✅ Crypto (50 criptomoedas)
3. ✅ Ações (50 ações)
4. ✅ Index (50 índices)
5. ✅ Commodities (50 commodities)

### Gráfico de Preços
- ✅ Candlestick chart com Lightweight Charts
- ✅ 6 períodos históricos: 5 anos, 1 ano, 6 meses, 1 mês, 1 semana, ao vivo
- ✅ Atualização em tempo real a cada 2 segundos no modo "ao vivo"
- ✅ Dados de Abertura, Máxima, Mínima, Fechamento Anterior

### Painel de Trading
- ✅ Botões de Comprar e Vender
- ✅ Botões de Day Trade: Subir e Descer
- ✅ Suporte a frações para Forex e Crypto
- ✅ Apenas unidades inteiras para Ações, Index, Commodities
- ✅ Cálculo automático do valor total

### Carteira Virtual
- ✅ Depósito via: PIX, Boleto, Cartão de Crédito, Transferência Bancária
- ✅ Saque via: PIX
- ✅ Saldo inicial: R$ 10.000,00
- ✅ Histórico de transações

### Design
- ✅ Tema escuro em tons de azul (azul real, azul petróleo, azul marinho, azul claro)
- ✅ Logo TW com gradiente
- ✅ Slogan: "Domine o mercado em tempo real."

## O Que Foi Implementado
- Sistema completo de autenticação (cadastro/login/logout)
- Dashboard responsivo com 3 colunas
- Integração com Finnhub API para dados de mercado
- Integração com Supabase para persistência de dados
- Gráfico de candlestick interativo + Live Chart (estilo IQ Option) via WebSocket
- Sistema de trading virtual com portfolio
- Modais de depósito e saque
- Página "Ativos Adquiridos" com abas Posições + Histórico (21/04/2026)
  - Busca por símbolo em ambas as abas
  - Filtro por tipo de ativo nas Posições (Forex/Crypto/Ações/Index/Commodities)
  - Filtro por ação no Histórico (Compra/Venda/Day Trade Alta/Day Trade Baixa)
  - Cotação ao vivo em cada card de posição com cálculo de P/L
- Correção do warning React setState-during-render em Login/Register (21/04/2026)
- Relógio digital no header (HH:MM:SS · DD MMM AAAA) ao lado do logo TW (21/04/2026)
- Live chart conectando ao Finnhub WebSocket (`wss://ws.finnhub.io`) com bootstrap inteligente, eixo de tempo HH:MM:SS visível e variação % corrigida (21/04/2026)
- Modo Day Trade redesenhado (26/04/2026):
  - Botão neon "Day Trade" em destaque (Subir/Descer ocultos por padrão)
  - Painel overlay na coluna direita com 2 opções: Opções Binárias e CFD
  - Opções Binárias: campo de valor + tempos (30s/1min/3min/5min/10min/15min) + Subir/Descer
  - CFD: campo de valor + Take Profit + Stop Loss + Subir/Descer
  - Botão Voltar em todas as etapas
  - Trades salvos no Supabase via `POST /api/trade` com metadata opcional (mode/expiry_seconds/take_profit/stop_loss); backend tem fallback `insert_trade_safe` se colunas não existirem no schema
- Histórico de Operações como página dedicada `/historico` (26/04/2026):
  - Botão "Histórico" no header ao lado de "Ativos Adquiridos"
  - Lista vertical com Horário, Ativo, Tipo, Valor Investido, Resultado, Lucro/Prejuízo
  - Tabs removidas de Ativos Adquiridos (apenas Posições agora)
  - Busca por símbolo + filtro por ação
- Opções Binárias com countdown e payout automático (26/04/2026):
  - Endpoint `POST /api/trade/binary/settle` calcula resultado, atualiza saldo e grava `binary_win`/`binary_loss` no Supabase
  - Payout 85% sobre o investimento ao ganhar; perda total ao errar a direção
  - Countdown grande visível durante a aposta com preço de entrada vs preço atual ao vivo (Finnhub WS)
  - Modal de resultado: trofeu verde "Você ganhou! +R$ X,XX" ou X vermelho "Você perdeu -R$ X,XX"
  - Auto-reset do formulário após "Continuar" (limpa valor e desmarca tempo)

## SQL recomendado (opcional — Supabase)
```sql
ALTER TABLE trades
  ADD COLUMN IF NOT EXISTS mode text,
  ADD COLUMN IF NOT EXISTS expiry_seconds integer,
  ADD COLUMN IF NOT EXISTS take_profit numeric,
  ADD COLUMN IF NOT EXISTS stop_loss numeric;
```
Sem este SQL os trades continuam sendo gravados normalmente, apenas sem a metadata Binary/CFD.

## Backlog (Features Futuras)

### P0 - Alta Prioridade
- [x] Histórico de trades (implementado como aba em Ativos Adquiridos)
- [x] Visualização do portfolio atual

### P1 - Média Prioridade
- [ ] Alertas de preço
- [ ] Stop Loss e Take Profit
- [ ] Gráficos de indicadores técnicos (RSI, MACD, etc.)
- [ ] Paginação server-side no histórico de trades (hoje limitado a 100)
- [ ] USD/BRL via endpoint live em vez de constante 5.05

### P2 - Baixa Prioridade
- [ ] Tema claro opcional
- [ ] Notificações push
- [ ] Ranking de traders
- [ ] Integração com redes sociais
- [ ] Conectar provedor real de WebSocket (atualmente simulado)
- [ ] Refatorar AcquiredAssetsPage.jsx em subcomponentes separados

## Credenciais de Teste
- **Email**: trader@teste.com
- **Senha**: trader123

## URLs
- **Frontend**: https://asset-trading-pro-1.preview.emergentagent.com
- **API**: https://asset-trading-pro-1.preview.emergentagent.com/api
