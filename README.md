# Financeiro

Controle financeiro pessoal mensal rodando localmente em um único container Docker.

- **Backend**: Node.js + Hono + Drizzle ORM + SQLite
- **Frontend**: React + Vite + Tailwind CSS (servido pelo próprio backend em produção)
- **Especificação**: veja [docs/blueprint.md](docs/blueprint.md)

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
- Backend (Hono): `http://localhost:3000`
