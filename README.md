# Financeiro

Controle financeiro pessoal mensal rodando localmente em um único container Docker.

- **Backend (`backend/`)**: **.NET 10 LTS**, C#, ASP.NET Core Minimal APIs, EF Core SQLite (modo WAL) e testes **xUnit**
- **Frontend (`client/`)**: **React 19**, TypeScript, Vite, Tailwind CSS v4 e Lucide Icons (servido pelo próprio backend em produção)
- **Especificação**: veja [docs/blueprint.md](docs/blueprint.md)
- **Diretrizes de arquitetura**: veja [AGENTS.md](AGENTS.md)
- **Histórico de mudanças**: veja [CHANGELOG.md](CHANGELOG.md)

## Arquitetura do Backend (Clean Architecture + SOLID)

```text
backend/
├── Financeiro.slnx
├── src/
│   ├── Financeiro.Domain/         # Modelos, erros de domínio e regras puras (zero dependências externas)
│   ├── Financeiro.Application/    # Abstractions (ports/ISP), Services e TelegramBotService
│   ├── Financeiro.Infrastructure/ # EF Core DbContext, repositórios SQLite, Backup local e clientes HTTP
│   └── Financeiro.Api/            # Program.cs (Composition Root), DTOs tipados (PatchValue<T>), Endpoints modulares e Middleware
└── tests/
    └── Financeiro.Tests/          # Testes xUnit separados em Domain/, Application/, Api/ e Integration/
```

## Principais Funcionalidades

- **Lançamentos mensais** com visão **Realizado vs Projetado**, categorias personalizadas e contas
- **Cartões de crédito** com fechamento/vencimento automático, compras parceladas em centavos inteiros e pagamento rápido de fatura
- **Recorrências & Projeção 6–12 meses** com materialização idempotente no mês
- **Planos de futuras compras** com simulação e conversão em lançamento ou parcelamento real
- **Caixinhas de metas / Reserva de emergência** com depósitos/resgates atômicos e aporte recorrente opcional
- **Importação/Exportação CSV** e backups automáticos/manuais do SQLite em `./data/backups/`
- **Bot do Telegram opcional** (long polling local ou fila via Google Apps Script) para lançamentos rápidos

## Como Instalar no Windows (Sem Programar)

1. Baixe `Financeiro-win-x64-*.zip` na aba **Releases** do GitHub.
2. Extraia a pasta em qualquer lugar (ex.: `Documentos\Financeiro`).
3. Dê duplo clique em **`Financeiro.exe`** (se aparecer o aviso azul do SmartScreen, clique em *Mais informações → Executar assim mesmo*).
4. O navegador abrirá automaticamente em `http://localhost:3000`. Mesmo ao fechar o navegador, o app continua rodando na bandeja do Windows (ícone verde **`F`** perto do relógio) com opções para abrir, fazer backup, abrir a pasta de dados, iniciar com o Windows e sair.
5. **Não precisa editar `.env`:** o Bot do Telegram opcional pode ser configurado direto em **Categorias & dados → Bot do Telegram** (incluindo detecção automática do Chat ID).

Para gerar o pacote portátil localmente no Windows:

```powershell
./scripts/build-release.ps1 -Version 0.3.0
```

## Rodar com Docker (Produção local)

```bash
docker compose up --build -d
```

Acesse em `http://localhost:3000` (ou pelo IP da sua máquina na rede local para abrir no celular).
Os dados ficam salvos em `./data/financeiro.db`.

## Rodar em Desenvolvimento

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173` (com proxy `/api` para o backend)
- Backend (.NET 10): `http://localhost:3000`

## Comandos Úteis

```bash
npm run typecheck   # Valida TypeScript (client) e compila backend/Financeiro.slnx
npm test            # Executa os testes xUnit
npm run build       # Gera client/dist e compila o backend em Release
```
