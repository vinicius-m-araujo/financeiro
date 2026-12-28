# Changelog

Todas as mudanças relevantes deste projeto são documentadas neste arquivo, seguindo o formato *Keep a Changelog* e [Conventional Commits](AGENTS.md).

## [Unreleased]

## [0.3.0] - 2026-12-28

### Adicionado
- **Aba dedicada `Configurações`**: centraliza Privacidade, Aparência, Backup rápido, Plano anual (Casal/Individual e nomes editáveis), Bot do Telegram e Backup & CSV, deixando a sidebar mais limpa e `Categorias & contas` focada apenas em categorias e contas.
- **Máscara monetária BRL em tempo real no modal Novo lançamento**: formatação automática com `.` de milhar e `,` de centavos, prefixo `R$` alinhado e `tabular-nums`.
- **Executável portátil Windows + System Tray (`Financeiro.Tray`)**: aplicativo `single-file` autossuficiente (sem Docker, Node ou .NET), sem janela de console, com abertura automática do navegador, bind padrão em `127.0.0.1` (`--lan` opcional), ícone na bandeja (*Abrir*, *Fazer backup*, *Abrir pasta de dados*, *Iniciar com o Windows*, *Sair*), script `scripts/build-release.ps1` e workflow `.github/workflows/release.yml`.
- **Configuração pela própria UI (`app_settings` no SQLite)**:
  - **Bot do Telegram** em **Configurações → Telegram** com link para `@BotFather`, mascaramento de token, teste de conexão (`getMe`), detecção de Chat ID em 1 clique (`getUpdates`) e recarga automática sem reiniciar (mantendo precedência de `.env`/variáveis de ambiente).
  - **Plano anual personalizável**: modo **Casal** ou **Individual** e nomes editáveis (padrão `Casal` / `Pessoa 1` / `Pessoa 2`).
- **Simulador "E se?" na aba Projeção**: simulação em memória de renda mensal (modos *Piso mínimo* e *Fixar em todos os meses*) e gasto variável extra por mês, com resumo comparativo do período (total, média mensal e diferença vs. atual) e linha de `Total` na tabela — sem alterar o banco de dados.
- **Aba "Plano anual" (metas do casal para 2027+)**: nova seção independente do extrato financeiro (`annual_goals` e `annual_goal_checkins`) com seletor de ano, filtro por responsável (`Casal | Vinícius | Luiza`), metas numéricas com barra de progresso e histórico de check-ins (ex.: *Emagrecer 12 kg*), metas checklist e ideias rápidas de 1 clique.
- **Aportes extras / variáveis nas Caixinhas de Metas**: botão **`+ Extra`** nos cards, toggle **`Aporte planejado` | `Valor livre / extra`** no modal de depósito, atalhos rápidos (`+R$ 50`, `+R$ 100`, `+R$ 200`, `+R$ 500`, `Completar meta`), prévia em tempo real do novo saldo/progresso e nota clara nos modais de criação de que o aporte fixo é opcional.
- **Modo "Valor da parcela" em compras parceladas**: opção de informar o valor de cada parcela + quantidade (em vez do valor total) nos modais **Novo lançamento → Parcelada** e **Cartões & Parcelas → Compra parcelada**, calculando automaticamente o valor total em centavos inteiros.
- **Adiantamento de parcelas e sugestões inteligentes**: nova opção de adiantar parcelas pendentes de compras parceladas (`POST /api/installments/{id}/advance` e modal dedicado `AdvanceInstallmentModal`) com escolha de estratégia (*últimas primeiro*, *próximas* ou *seleção manual*), mês de alocação e desconto opcional em `R$`. Inclui motor determinístico de sugestões (`GET /api/installments/suggestions`) baseado na folga real do mês (entradas já recebidas menos despesas comprometidas, com margem de segurança de 20%), exibido na **Visão Geral** e em **Cartões & Parcelas** junto com barra de progresso e saldo restante de cada parcelamento.
- **Backend migrado para .NET 10 LTS (`backend/Financeiro.slnx`)**: Clean Architecture (`Domain`, `Application`, `Infrastructure` com EF Core SQLite, `Api` com Minimal APIs, `BackgroundService` do Telegram e testes xUnit) preservando 100% dos dados em `./data/financeiro.db` e mantendo `server/` lado a lado até a validação final.
- **Metas com aporte mensal recorrente & Reserva de Emergência**: opção de informar aporte mensal (calculando automaticamente o tempo/mês previsto até a meta e criando despesa mensal recorrente), débito/crédito automático no extrato ao guardar/resgatar na caixinha (marcado por padrão) e modal pronto de **Reserva de Emergência** (ex.: 3, 6 ou 12 meses).
- **Recorrências via Bot do Telegram**: suporte a compras e entradas recorrentes mensais (`mensal`, `recorrente`, `todo mês`, `fixo`) e anuais (`anual`, `todo ano`) com criação automática da `recurring_rule`, materialização do mês inicial e botão inline **Desfazer**.
- **Edição de cartões de crédito**: botão de editar nos cards da aba **Cartões** para alterar nome, dia de fechamento, vencimento, limite e cor (`PATCH /api/credit-cards/:id`).
- **Inbox 24/7 via Google Apps Script (`integrations/google-apps-script/Code.gs`)**: modo opcional para receber mensagens do Telegram via webhook gratuito em Planilha Google (sem limite de 24h), com suporte a 2+ `chat_id`s, deduplicação persistente `(chat_id, message_id)` e offset no SQLite, uso da data real (`message.date`) no fuso `America/Sao_Paulo` e resposta em *reply*.
- **Bot do Telegram opcional (long polling local)**: envio de gastos/entradas por mensagem curta em PT-BR (ex.: `almoço 35,90`, `uber 24,50 nubank`, `notebook 3000 10x inter`) com parser determinístico offline, origem `telegram`, whitelist por `TELEGRAM_ALLOWED_CHAT_IDS`, botão inline **Desfazer** e comandos `/resumo`, `/desfazer` e `/ajuda`.
- **Caixinhas de metas (`savings_boxes` e `savings_box_movements`)**: nova aba **Caixinhas** (acessível no menu lateral, na navegação mobile e pela Visão geral) para criar metas com valor-alvo em centavos, prazo opcional com sugestão de aporte mensal, barra de progresso, registro atômico de depósitos/resgates e histórico de movimentações.
- Backup automático do SQLite no encerramento do servidor/Docker (`SIGTERM`/`SIGINT`), snapshot automático via `pagehide` ao fechar a aba (com cooldown), histórico de backups em `./data/backups/` e botão rápido **Fazer backup** na barra lateral e no mobile.
- Modelo de planilha CSV para download (`GET /api/import-export/csv/template` e botão *Baixar modelo (.csv)* em Categorias & CSV) compatível com Excel/Planilhas.
- Modo **Parcelada** integrado ao modal de criação de transações (com número de parcelas, quantidade já paga, alinhamento opcional de parcelas já pagas em meses anteriores e suporte também em Cartões).
- Criação rápida de categoria inline (com nome e cor) dentro do modal de criação/edição de transações, compras parceladas, planos de compra e regras recorrentes (`CategorySelectWithCreate`).
- Criação rápida de gastos/entradas recorrentes (ex.: Aluguel) direto no modal de lançamento e via atalho *Gasto recorrente* na Visão geral e no Extrato.
- Materialização automática e idempotente de regras recorrentes ao abrir o mês inicial ou avançar para os próximos meses (com suporte em `recurring_skips` ao remover uma única ocorrência mensal).

### Corrigido
- Indicador de conexão do banco na sidebar (`SQLite Local conectado`): corrigida divergência em `App.tsx` que esperava `database: "connected"` enquanto `/api/health` retorna `database: "ok"`.
- Metas anuais decrescentes (ex.: emagrecer `76 → 68 kg`): adicionado campo opcional `initial_value` em `annual_goals` (com migração automática `ALTER TABLE`) para calcular progresso corretamente e só concluir quando `current_value <= target_value`.
- Eliminada a condição de corrida na materialização paralela de recorrências (`RecurrenceService.MaterializeMonth`) com `lock` em processo e índice único parcial em `(recurring_rule_id, competence_month)` no SQLite (`idx_transactions_recurring_rule_month`), evitando lançamentos recorrentes duplicados ao navegar entre meses.
- Bot do Telegram: compras lançadas em cartão de crédito agora entram automaticamente com status `pending` (Pendente), salvo quando o usuário informa explicitamente `pago`/`#pago`.
- Propagação de edições em lançamentos recorrentes: editar um lançamento vinculado a uma regra recorrente (ou atualizar a própria regra em Projeção) agora atualiza a `recurring_rule` e todas as ocorrências futuras ainda `pending` a partir do mês editado (preservando meses já pagos e oferecendo opção *Aplicar alterações também aos próximos meses pendentes* no modal).

### Removido
- Removido o backend legado em Node.js/Hono (`server/`) após validação completa do backend em **.NET 10 LTS** (`backend/Financeiro.slnx`).

### Alterado
- Na criação de caixinhas e no **Modelo: Reserva de Emergência**, a opção *Lançar aporte mensal como despesa recorrente* agora vem desmarcada por padrão — os aportes só entram no extrato quando você registra um depósito real (**Guardar** / **+ Extra**).
- **Refatoração Clean Architecture & SOLID no backend .NET 10**:
  - `Financeiro.Domain`: modelos desacoplados em `Models/` (1 modelo por arquivo).
  - `Financeiro.Application`: portas segregadas (ISP) em `Abstractions/`, serviços isolados em `Services/` com `ReferenceValidator` compartilhado, `IRecurrenceMaterializer`/`IRecurrenceRuleUpdater` (DIP), `IBackupStorage` (removendo I/O de disco de `ImportExportService`), e `TelegramMessageFormatter` extraído de `TelegramBotService`.
  - `Financeiro.Infrastructure`: entidades, `DatabaseInitializer`, `FinanceiroDbContext`, `SqliteDatabaseHealthCheck`, repositórios individuais em `Persistence/Repositories/`, `Backup/` (`LocalBackupStorage`), `Telegram/` e extensão `AddFinanceiroInfrastructure`/`AddFinanceiroApplication` em `DependencyInjection.cs`.
  - `Financeiro.Api`: endpoints modulares por domínio em `Endpoints/`, `DomainErrorMiddleware`, `Configuration/AppEnv.cs`, `Background/TelegramBotBackgroundService.cs` e `Program.cs` enxuto como Composition Root.
  - `Financeiro.Tests`: testes organizados em `Domain/`, `Application/` e `Integration/`, incluindo novos testes unitários para `TelegramMessageFormatter` e `ImportExportService` em memória.
- Nova paleta editorial **Warm Ivory / Warm Charcoal** aplicada em todas as telas (claro e escuro): fontes **`Newsreader`** (títulos) + **`Plus Jakarta Sans`** (corpo e números `tabular-nums`), sidebar creme/carvão, card hero **Sobra prevista** em verde sólido, terracota para saídas e badges pílula âmbar para pendentes.
- `package.json`, `AGENTS.md` e `docs/blueprint.md` atualizados para a stack **React 19 + .NET 10 LTS + EF Core SQLite**.
- Extrato: adicionado filtro de meio de pagamento (**Todos os meios**, **Só cartões**, **Sem cartão** ou cartão específico).
- Cartões: cards compactos clicáveis em grid que abrem um modal com a fatura detalhada, substituindo a lista lateral fixa.
- Bot do Telegram: fluxo em etapas na mesma mensagem — pergunta **Pago / Pendente**, depois **Esse mês / Mês que vem** (quando for cartão de crédito), depois **categoria**, e ao final remove os botões e exibe um resumo da **saúde financeira** do mês.
- Removidos os atalhos de **Caixinhas** e **Importar CSV** da barra de ações rápidas da Visão geral (com quebra de linha em `flex-wrap`) para eliminar a rolagem horizontal.
- Substituídos todos os seletores nativos de data e mês por componentes clicáveis customizados (`DatePickerField` e `MonthPickerField`) integrados ao tema Stone Green claro/escuro e sem clipping em modais.
- Redesign completo da interface inspirado no Monetis (`Stone Green Fintech`): sidebar fixa no desktop + bottom navigation no mobile, tema claro/escuro com tokens CSS, tipografia `Sora` + `DM Sans` com `tabular-nums`, modo de privacidade (`••••••`), quick actions, skeletons de carregamento, toast de sincronização e gráfico de fluxo de 6 meses em HTML/Tailwind sem SVG pesado.

## [0.2.0] - 2026-12-07

### Adicionado
- **Fase 5 (Importação CSV & Backup)**: parser CSV extensível (`CsvStatementParser`), pré-visualização e importação em lote, exportação mensal em `.csv` e download de backup consistente do SQLite (`.db`).
- **Fase 4 (Planos de Futuras Compras & Simulador)**: cadastro de desejos/planos com prioridade, toggle de simulação na projeção 6–12m e conversão atômica em lançamento ou parcelamento real.
- **Fase 3 (Recorrências & Projeção 6–12m)**: regras recorrentes mensais/anuais com materialização idempotente no mês e painel de projeção de 6 ou 12 meses com comparativo leve em HTML/Tailwind CSS (sem SVG pesado).
- **Fase 2 (Cartões & Parcelas)**: cadastro de múltiplos cartões com dia de fechamento e vencimento, cálculo automático da fatura (com override manual), compra parcelada atômica em centavos e pagamento rápido de fatura.
- **Fase 1 (Núcleo Mensal)**: CRUD completo de lançamentos (entradas/saídas, status pago/pendente, competência editável), categorias personalizadas e contas opcionais, com resumo **Realizado vs Projetado**.
- Arquitetura em camadas SOLID no backend (`domain/`, `repositories/ports`, `repositories/sqlite`, `services/`, `routes/`, `container.ts`) e frontend (`api/`, `hooks/`, `components/`, `features/`), validação `zod` e suíte de testes unitários com `node --test`.
- Regra de manutenção contínua de changelog e preferência por gráficos leves sem SVG pesado no `AGENTS.md`.

## [0.1.0] - 2026-12-07

### Adicionado
- Estrutura inicial Day 0 em monorepo TypeScript (`client/` + `server/`) com container único Docker (`Dockerfile` e `docker-compose.yml`).
- Banco SQLite com Drizzle ORM em modo WAL, schema inicial e seed automático de categorias padrão em PT-BR.
- Shell inicial React + Vite + Tailwind CSS com tema claro/escuro, navegação por mês e conexão aos endpoints `/api/health` e `/api/overview`.
- Blueprint de produto e arquitetura (`docs/blueprint.md`) e diretrizes SOLID (`AGENTS.md`).
