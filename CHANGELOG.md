# Changelog

Todas as mudanças relevantes deste projeto são documentadas neste arquivo, seguindo o formato *Keep a Changelog* e [Conventional Commits](AGENTS.md).

## [Unreleased]

### Adicionado
- Regra de manutenção contínua de changelog e preferência por gráficos leves sem SVG pesado no `AGENTS.md`.

## [0.1.0] - 2026-12-07

### Adicionado
- Estrutura inicial Day 0 em monorepo TypeScript (`client/` + `server/`) com container único Docker (`Dockerfile` e `docker-compose.yml`).
- Banco SQLite com Drizzle ORM em modo WAL, schema inicial e seed automático de categorias padrão em PT-BR.
- Shell inicial React + Vite + Tailwind CSS com tema claro/escuro, navegação por mês e conexão aos endpoints `/api/health` e `/api/overview`.
- Blueprint de produto e arquitetura (`docs/blueprint.md`) e diretrizes SOLID (`AGENTS.md`).
