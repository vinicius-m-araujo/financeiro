# Blueprint Day 0 — Controle Financeiro Pessoal

Documento de definição técnica e de produto consolidado a partir do alinhamento inicial.

## 1. Visão Geral & Decisões de Arquitetura

| Dimensão | Decisão |
| --- | --- |
| **Modelo de execução** | App Web local em **container único Docker** (`docker compose up`) |
| **Stack / Linguagem** | **React 19 + TypeScript (`client/`)** + **.NET 10 LTS / C# (`backend/`)** |
| **Backend** | **.NET 10 LTS** + **ASP.NET Core Minimal APIs** + **EF Core SQLite** (arquivo local em volume `./data`) |
| **Frontend** | **React** + **Vite** + **Tailwind CSS** (servido estaticamente pelo ASP.NET Core em `wwwroot/`) |
| **Idioma & Moeda** | Português (PT-BR), valores em **BRL (`R$`)** armazenados em **centavos inteiros** |
| **Tema & Acesso** | Tema Claro/Escuro alternável, layout responsivo (PC + celular na rede local), sem login |

## 2. Regras de Domínio (Flexibilidade + Controle Mensal)

### 2.1 Visão Mensal & Contas Opcionais
- O foco principal é a competência mensal (`YYYY-MM`): **Entradas − Saídas = Sobra do mês**.
- Contas simples (ex: *Nubank*, *Carteira*, *Conta Salário*) são **opcionais** e servem para organização, sem exigir transferências rígidas ou travar a virada de mês.

### 2.2 Status Pago / Pendente & Recorrências
- Todo lançamento possui status **`paid`** (Pago/Recebido) ou **`pending`** (Previsto/Pendente).
- O painel mensal exibe simultaneamente:
  - **Realizado**: soma apenas dos itens `paid`.
  - **Projetado**: soma de `paid` + `pending` (incluindo contas fixas e parcelas do mês).
- **Recorrências** (`monthly` / `yearly`) materializam automaticamente lançamentos previstos ao criar a regra e ao navegar para meses seguintes, respeitando remoções pontuais via `recurring_skips` sem precisar recadastrar todo mês. Ao editar um lançamento vinculado a uma regra (com `applyToFuture = true`) ou editar a regra recorrente, as alterações se propagam para a regra e para os lançamentos futuros `pending` sem afetar meses já `paid`.

### 2.3 Cartões de Crédito & Parcelas
- Suporte a **múltiplos cartões**, cada um com `closingDay` (dia de fechamento) e `dueDay` (dia de vencimento).
- Ao lançar uma compra à vista ou parcelada em um cartão:
  - Se o dia da compra for anterior ao `closingDay`, entra na fatura do mês atual; caso contrário, cai na fatura do mês seguinte.
  - O usuário pode **ajustar manualmente o mês de competência** (`competenceMonth`) de qualquer lançamento para manter flexibilidade.
- Compras parceladas criam um `installment_group` e N transações mensais numeradas (`1/N .. N/N`).

### 2.4 Planos de Futuras Compras + Simulador de Impacto
- Lista dedicada para planejar compras futuras (ex: notebook, viagem, móvel) com:
  - Valor estimado, número de parcelas, cartão opcional, categoria e mês pretendido.
  - Flag **`isSimulated`**: quando ativada, projeta o impacto da compra no gráfico/tabela dos **próximos 6 a 12 meses** sem poluir os gastos reais.
  - Ação **"Efetivar compra"**: converte o plano em lançamentos/parcelas reais.

### 2.5 Categorias, Importação & Backup
- **Categorias personalizáveis** (nome, tipo `income`/`expense`/`both`, cor) com seed inicial em PT-BR e criação/edição livre pelo usuário. Sem tags nem tetos rígidos de orçamento.
- **Importação CSV** para extratos bancários e faturas de cartão, além de **exportação e backup direto do arquivo SQLite** (`./data/financeiro.db`).

### 2.6 Caixinhas de Metas (`savings_boxes` e `savings_box_movements`)
- Metas financeiras independentes do saldo realizado do mês (ex.: *Reserva de emergência*, *Viagem*) com `targetAmountCents`, `currentAmountCents`, `targetMonth` opcional (para cálculo automático de aporte mensal sugerido) e flag `isArchived`.
- Histórico atômico de `deposit` e `withdraw` em `savings_box_movements`, impedindo resgate acima do saldo acumulado da caixinha.

### 2.7 Bot do Telegram (Long Polling Local ou Inbox 24/7 — Opcional)
- Ativado apenas quando `TELEGRAM_BOT_TOKEN` é configurado no ambiente, sem exigir exposição de portas, domínio ou HTTPS.
- Protegido por whitelist obrigatória `TELEGRAM_ALLOWED_CHAT_IDS` (suporta 2 ou mais `chat_id`s separados por vírgula; quando vazia, apenas informa o `chat_id` do remetente).
- Suporta modo **Inbox 24/7** opcional via Google Apps Script + Planilha Google (`TELEGRAM_INBOX_URL` e `TELEGRAM_INBOX_SECRET`), eliminando o limite de 24h da fila de `getUpdates` quando o Docker fica desligado.
- Deduplicação e estado persistidos no SQLite (`telegram_state` e `telegram_processed_messages` com `UNIQUE(chat_id, message_id)`), usando `message.date` (fuso `America/Sao_Paulo`) e resposta em *reply* na mensagem original.
- Fluxo sequencial em botões inline na mesma mensagem: **Pago / Pendente** → **Esse mês / Mês que vem** (quando cartão) → **Categoria** → resumo da **saúde financeira** do mês.

## 3. Estrutura do Repositório

```text
financeiro/
├── docs/blueprint.md         # Este documento
├── client/                   # SPA React + Vite + Tailwind + TypeScript
├── backend/                  # Solution .NET 10 (Domain, Application, Infrastructure, Api, Tests)
├── integrations/             # Google Apps Script (Inbox 24/7 opcional para Telegram)
├── data/                     # Persistência do SQLite (volume Docker)
├── Dockerfile                # Multi-stage build (node:24 -> dotnet/sdk:10.0 -> aspnet:10.0)
└── docker-compose.yml        # Orquestração local em 1 comando
```

## 4. Roadmap de Implementação

1. **Fase 0 (Scaffold — concluída)**: Monorepo TypeScript, Docker container único, SQLite + Drizzle schema completo, seed de categorias e shell web com dark/light mode conectado à API.
2. **Fase 1 (Núcleo Mensal — concluída)**: CRUD de Lançamentos (Entradas/Saídas), status Pago/Pendente, Categorias e Contas opcionais, resumo Realizado vs Projetado.
3. **Fase 2 (Cartões & Parcelas — concluída)**: Cadastro de cartões (fechamento/vencimento), cálculo automático de fatura, criação/edição de compras parceladas e visão de fatura por cartão.
4. **Fase 3 (Recorrências & Projeção 6–12 meses — concluída)**: Motor de recorrências mensais/anuais + página e comparativo leve (HTML/Tailwind, sem SVG pesado) de projeção futura.
5. **Fase 4 (Planos de Futuras Compras & Simulador — concluída)**: Cadastro de planos, toggle de simulação na projeção de 6–12 meses e conversão para compra real.
6. **Fase 5 (Importação CSV & Backup — concluída)**: Importação CSV com pré-visualização, exportação mensal CSV e download de backup consistente do SQLite.
