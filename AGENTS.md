# AGENTS.md — Diretrizes de Arquitetura, SOLID e Desenvolvimento

Este documento define as regras arquiteturais, padrões **SOLID** e convenções técnicas que qualquer agente ou desenvolvedor deve seguir ao evoluir este repositório.

Consulte também [docs/blueprint.md](docs/blueprint.md) antes de iniciar novas funcionalidades.

---

## 1. Visão Geral & Comandos

- **Arquitetura de execução**: App web local em **container único Docker** (`Dockerfile` + `docker-compose.yml`). Em produção, o backend **.NET 10 LTS** (ASP.NET Core Minimal APIs) serve a API (`/api/*`) e os arquivos estáticos do frontend (`wwwroot/`).
- **Stack**:
  - **Backend (`backend/`)**: **.NET 10 LTS**, C#, ASP.NET Core Minimal APIs, EF Core SQLite (`Microsoft.EntityFrameworkCore.Sqlite`, modo WAL, persistido em `./data`), testes com **xUnit**.
  - **Frontend (`client/`)**: React 19, Vite, Tailwind CSS v4, Lucide Icons, TypeScript (`Bundler`).
- **Comandos principais (na raiz)**:
  - `npm run dev` — sobe API .NET (`dotnet watch`) e frontend Vite em paralelo
  - `npm run typecheck` — valida TypeScript em `client` e compila `backend/Financeiro.slnx`
  - `npm test` — executa testes xUnit (`dotnet test backend/Financeiro.slnx`)
  - `npm run build` — gera `client/dist` e compila `backend/Financeiro.slnx` em `Release`
  - `docker compose up --build -d` — builda e sobe o container único local

---

## 2. Arquitetura em Camadas

Todo código novo no backend e no frontend deve respeitar fronteiras claras de responsabilidade.

### 2.1 Backend (`backend/src/`)

Estrutura por camadas (Clean Architecture):

```text
backend/
├── Financeiro.slnx
├── Directory.Build.props
├── Directory.Packages.props
├── src/
│   ├── Financeiro.Domain/         # Entidades, erros e funções puras (zero dependências externas)
│   ├── Financeiro.Application/    # Ports (interfaces), Services e TelegramBotService
│   ├── Financeiro.Infrastructure/ # EF Core DbContext (snake_case), repositórios SQLite, Backup, HttpClient Telegram/Inbox
│   └── Financeiro.Api/            # Composition root (Program.cs), Minimal APIs (/api/*), TelegramBotBackgroundService
└── tests/
    └── Financeiro.Tests/          # Testes xUnit (domínio + serviços + SQLite)
```

Fluxo estrito de dependências:

```text
routes/ ──▶ services/ ──▶ domain/
                │             ▲
                ▼             │
        repositories/ports ◀──┴── repositories/sqlite (Drizzle + better-sqlite3)
```

**Regras obrigatórias de isolamento**:
- `domain/` **não pode importar** `hono`, `drizzle-orm`, `better-sqlite3`, `node:fs` nem `env.ts`. Contém apenas TypeScript puro (cálculos financeiros, regras de fatura, divisão de parcelas, projeções).
- `services/` **não pode importar** `hono` nem instanciar queries SQL/Drizzle diretamente; deve receber repositórios e provedores via construtor ou parâmetro de fábrica.
- `routes/` **não pode importar** `db/index.ts` nem `sqlite` diretamente (nota: `routes/health.ts` do Day 0 é o ponto de partida mínimo; todas as rotas de negócio novas devem passar por `services/`).
- `index.ts` (ou um `container.ts` dedicado) atua como **Composition Root**, conectando implementações concretas às abstrações.

### 2.2 Frontend (`client/src/`)

Estrutura alvo por responsabilidade:

```text
client/src/
├── api/            # Cliente HTTP tipado e normalização de erros (/api/*)
├── hooks/          # Custom hooks de estado/dados (consomem api/)
├── features/       # Módulos por domínio (transactions, cards, plans, projection, categories)
├── components/     # Componentes de UI reutilizáveis e puros (sem fetch direto)
├── lib/            # Utilitários puros (formatação BRL, manipulação segura de YYYY-MM)
├── App.tsx         # Shell de navegação, tema e composição das features
└── main.tsx        # Bootstrap React
```

**Regras obrigatórias no frontend**:
- Componentes de apresentação em `components/` não fazem `fetch` nem conhecem detalhes de endpoints HTTP.
- Toda comunicação HTTP passa por funções tipadas em `api/`.
- Regras não triviais de cálculo ou formatação ficam em `lib/` (funções puras), nunca duplicadas dentro de JSX.

---

## 3. Aplicação Obrigatória de SOLID

### S — Single Responsibility Principle (SRP)
- Cada módulo, classe ou função deve ter um único motivo para mudar.
- Separe explicitamente:
  1. **Transporte/Validação HTTP** (ler query/body, validar schema, retornar `200`/`201`/`400`/`404`).
  2. **Orquestração de caso de uso** (transações de negócio, coordenação entre repositórios).
  3. **Regra de cálculo pura** (ex.: determinar `competenceMonth` de fatura pelo `closingDay`; distribuir centavos de uma compra parcelada).
  4. **Persistência SQL** (queries Drizzle e mapeamento de linhas para objetos de domínio).
- Mantenha funções curtas, com *early returns* e baixa profundidade de aninhamento.

### O — Open/Closed Principle (OCP)
- Projete pontos de extensão para comportamentos variáveis sem editar o núcleo estável:
  - **Importação CSV**: defina uma interface `CsvStatementParser` / estratégia por layout bancário em vez de um `if/else` gigante dentro do serviço de importação.
  - **Recorrências e Projeções**: trate frequências (`monthly`, `yearly`) e fontes de projeção (recorrências, parcelas, `purchase_plans` simulados) via mapeamentos ou calculadoras componíveis.
- Prefira tabelas de mapeamento e composição de funções a `switch` espalhados por múltiplos arquivos.

### L — Liskov Substitution Principle (LSP)
- Qualquer implementação concreta de uma interface (ex.: `SqliteTransactionRepository` e um futuro `InMemoryTransactionRepository` para testes, ou diferentes `CsvStatementParser`) deve honrar integralmente:
  - pré-condições e pós-condições do contrato;
  - tipos de retorno e semântica de `null`/erros de domínio;
  - ausência de efeitos colaterais inesperados (ex.: um método de leitura nunca deve mutar estado).

### I — Interface Segregation Principle (ISP)
- Prefira interfaces e DTOs pequenos e específicos por caso de uso em vez de interfaces inchadas com dezenas de métodos opcionais.
- Exemplo no backend: se um serviço apenas lê dados de resumo mensal, ele deve depender de um contrato de leitura (`MonthlyTransactionReader`), não de um repositório completo com métodos de escrita e remoção em lote.
- Exemplo no frontend: passe apenas as props necessárias ao componente em vez de repassar objetos inteiros de estado global.

### D — Dependency Inversion Principle (DIP)
- Módulos de alto nível (`services/`) e regras de negócio (`domain/`) dependem de **abstrações** (interfaces TypeScript), nunca de detalhes concretos de infraestrutura (`better-sqlite3`, `Date.now()` acoplado, `fs`).
- Injete dependências explicitamente (ex.: `{ transactionRepo, cardRepo, clock }`) para permitir testes unitários rápidos e determinísticos sem tocar no disco ou na rede.
- Deixe a escolha das implementações concretas isolada no *Composition Root* (`server/src/index.ts`).

---

## 4. Invariantes do Domínio Financeiro

Estas regras protegem a integridade dos dados financeiros e **nunca** devem ser violadas:

1. **Dinheiro sempre em centavos inteiros**:
   - Armazene, some, subtraia e trafegue valores monetários como inteiros (`amountCents`, `totalAmountCents`, `limitCents`), nunca em ponto flutuante (`R$ 10,50` = `1050`).
   - Converta para exibição apenas na camada de apresentação (`formatCents` em `client/src/lib/format.ts`).
   - Ao parcelar um valor, garanta que a soma de todas as parcelas seja **exatamente igual** ao `totalAmountCents` (ajuste o resto inteiro na primeira ou última parcela de forma determinística).
2. **Datas e Competência sem bug de fuso horário**:
   - Persista datas como string ISO `YYYY-MM-DD` e competências mensais como `YYYY-MM`.
   - Não converta `YYYY-MM` ou `YYYY-MM-DD` via `new Date("2026-12-01")` em UTC para depois ler mês/dia local (evita deslocamento de dia/mês).
3. **Flexibilidade do usuário**:
   - O cálculo automático de `competenceMonth` pelo `closingDay` do cartão é o padrão, mas o usuário sempre pode sobrescrever `competenceMonth` manualmente.
   - Itens de `purchase_plans` com `isSimulated = true` entram apenas em projeções/simulações; **nunca** devem ser contabilizados no saldo realizado do mês.
4. **Localidade & UX**:
   - Interface 100% em **Português (PT-BR)**, moeda **BRL (`R$`)**, responsiva (desktop e celular na rede local) e compatível com tema claro e escuro.
   - Sem autenticação obrigatória (uso individual local).

---

## 5. Qualidade, Testes e Checklist de Entrega

- **Zero duplicação**: extraia helpers compartilhados quando duas rotinas repetirem a mesma lógica de negócio ou transformação.
- **Validação na borda**: toda rota `POST`/`PUT`/`PATCH` deve validar o payload antes de chamar o serviço e retornar erros claros em português.
- **Tratamento uniforme de erros**: use classes/tipos de erro de domínio explícitos (ex.: `ValidationError`, `NotFoundError`) mapeados de forma centralizada para respostas HTTP adequadas.
- **Testes**:
  - Toda lógica pura em `domain/` (cálculo de fatura, rateio de parcelas, projeção 6–12m, parser CSV) deve possuir testes unitários determinísticos.
  - Serviços em `services/` devem ser testados com repositórios *in-memory* ou SQLite `:memory:`.
- **Verificação obrigatória antes de concluir qualquer alteração**:
  1. `npm run typecheck` passa sem erros.
  2. `npm run build` passa sem erros.
  3. Testes automatizados relevantes passam após a última edição (`npm test`).
  4. Caso alguma decisão arquitetural ou de schema mude, atualizar [docs/blueprint.md](docs/blueprint.md).
  5. Atualizar [CHANGELOG.md](CHANGELOG.md) na seção `[Unreleased]` para toda mudança relevante.

---

## 6. Versionamento & Commits (Conventional Commits)

- **Sempre ir commitando ao longo do desenvolvimento**: ao concluir cada unidade lógica de trabalho (ex.: uma nova rota/serviço, componente de feature, correção ou atualização de docs) e após passar nas verificações (`typecheck`, `build` e testes), crie o commit imediatamente. Evite acumular várias alterações não relacionadas em um único commit gigante.
- **Formato obrigatório (Conventional Commits)**:
  ```text
  <tipo>(<escopo opcional>): <descrição curta e objetiva>
  ```
  - `feat`: nova funcionalidade (ex.: `feat(transactions): adicionar CRUD de lançamentos mensais`)
  - `fix`: correção de bug (ex.: `fix(cards): ajustar competência quando compra ocorre no fechamento`)
  - `refactor`: refatoração sem mudança de comportamento (ex.: `refactor(server): extrair camada de serviço`)
  - `test`: adição ou atualização de testes (ex.: `test(domain): validar rateio de parcelas em centavos`)
  - `docs`: documentação (ex.: `docs: atualizar blueprint com fluxo de projeções`)
  - `chore`: configuração, dependências, Docker ou scripts (ex.: `chore: inicializar projeto Day 0`)
- **Higiene do repositório**:
  - Nunca commitar `node_modules/`, `dist/`, `server/dist/`, `client/dist/`, `.env` ou bancos locais (`data/*.db*`).
  - Sempre conferir `git status` antes de `git add` / `git commit`.

---

## 7. Changelog Contínuo (`CHANGELOG.md`)

- Mantenha [CHANGELOG.md](CHANGELOG.md) na raiz sempre atualizado na seção `[Unreleased]` a cada mudança relevante (nova funcionalidade, correção de bug, alteração de schema/API ou ajuste de infraestrutura).
- Siga o formato *Keep a Changelog* em PT-BR com categorias: `Adicionado`, `Alterado`, `Corrigido`, `Removido`.
- Cada entrada deve descrever em 1 linha objetiva o impacto prático da mudança.
- Ao concluir uma fase do [docs/blueprint.md](docs/blueprint.md) ou publicar uma versão, promova os itens de `[Unreleased]` para uma seção datada (ex.: `## [0.2.0] - YYYY-MM-DD`).

---

## 8. Preferências de UI & Gráficos

- Evite bibliotecas de gráficos pesadas ou SVGs complexos; prefira barras e comparativos leves em HTML + Tailwind CSS.
