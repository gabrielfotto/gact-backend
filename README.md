# GACT — API

Backend NestJS da conta digital GACT: cadastro/autenticação de usuários, carteira por usuário e transações (depósito, transferência e estornos).

## Stack

- NestJS 12 (ESM), TypeORM, PostgreSQL
- CQRS (`@nestjs/cqrs`)
- Auth JWT (`@nestjs/authentication`) + hash Argon2id
- Rate limit (`@nestjs/throttler`)
- Testes com Vitest (unitários + integração)
- Postgres via Docker Compose

## Setup

1. Copie o ambiente e ajuste as variáveis:

```bash
cp .env.example .env
```

Gere uma chave HS256 com pelo menos 32 bytes:

```bash
openssl rand -base64 32
```

2. Suba o Postgres (Docker) e a API:

```bash
docker compose up -d
npm install
npm run migration:run
npm run start:dev
```

A API sobe em `http://localhost:3000` (ou `PORT` do `.env`). O Compose usa as variáveis `POSTGRES_*` do `.env` (porta padrão `5432`).

Para integração, o banco de teste é `gact_test` (ver `.env.test`). Crie o database se ainda não existir, por exemplo:

```bash
docker compose exec postgres psql -U postgres -c 'CREATE DATABASE gact_test;'
```

## Scripts

| Comando | Uso |
| --- | --- |
| `docker compose up -d` | Postgres |
| `npm run start:dev` | API em watch |
| `npm run start:prod` | `node dist/main` (após `npm run build`) |
| `npm test` | Testes unitários (`*.spec.ts`) |
| `npm run test:integration` | Integração HTTP + Postgres (`*.integration-spec.ts`, `.env.test`) |
| `npm run migration:run` | Aplica migrations |
| `npm run format` | Prettier em `src/` e `test/` |

## API (mapa)

Rotas públicas não exigem sessão. As demais exigem cookies httpOnly (`gact_access_token` / `gact_refresh_token`; em prod `__Host-gact_*`) enviados com `credentials: 'include'`.

| Método | Rota | Auth | Descrição |
| --- | --- | --- | --- |
| `POST` | `/users` | pública | Cadastro (+ cria carteira) |
| `POST` | `/users/sign-in` | pública | Login (Set-Cookie + `{ expiresIn }`, ou challenge 2FA) |
| `POST` | `/users/sign-in/email-pin` | pública | Confirma PIN 2FA e grava cookies |
| `POST` | `/users/token/refresh` | pública | Renova tokens (refresh no cookie) |
| `POST` | `/users/token/revoke` | pública | Revoga refresh e limpa cookies (logout) |
| `POST` | `/users/password-recovery` | pública | Solicita PIN por e-mail |
| `POST` | `/users/password-reset` | pública | Redefine senha com PIN |
| `GET` | `/users/me` | cookie | Usuário autenticado |
| `GET` | `/users/:id` | cookie | Busca usuário |
| `GET` | `/wallets/me` | cookie | Carteira (saldo + `addressId`) |
| `GET` | `/transactions` | cookie | Lista paginada |
| `POST` | `/transactions` | cookie | Cria operação (`deposit`, `transfer`, `reverse_deposit`, `reverse_transfer`) |

Coleções Postman em `src/users/` e módulos relacionados, quando existirem.

## Testes

- **Unitários** (`npm test`): Vitest — commands/handlers, domain (`WalletDomain` / `TransactionDomain`), `money.ts`, DTOs, repositórios mockados, etc.
- **Integração** (`npm run test:integration`): HTTP real + Postgres via Supertest (`*.integration-spec.ts`); usa `.env.test`. O helper `test/create-test-app.ts` usa Argon2 de custo baixo e desliga o `ThrottlerGuard` para a suíte não bater no rate limit. E2E de browser/sistema deployado não faz parte deste repo.

## Documentação

- [Arquitetura e decisões](docs/architecture.md)
- [Entidades do domínio](docs/entities.md)

Demo da aritmética de dinheiro (Number vs BigInt):

```bash
npx tsx scripts/demo-float-money-loss.ts
```

## Diferenciais cobertos

| Item | Como |
| --- | --- |
| Docker | `docker-compose.yml` — Postgres 18 Alpine |
| Testes unitários | `npm test` |
| Testes de integração | `npm run test:integration` (HTTP + Postgres) |
| Documentação | Este README + `docs/architecture.md` + `docs/entities.md` |
| Observabilidade | `@nestjs/observe` — ativo só com `NODE_ENV=production`; chaves via `npx @nestjs/observe link` |
