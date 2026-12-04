# Carteira digital — API

Backend NestJS de carteira digital: cadastro/autenticação de usuários, carteira por usuário e transações (depósito, transferência e estornos).

## Stack

- NestJS 12 (ESM), TypeORM, PostgreSQL
- CQRS (`@nestjs/cqrs`)
- Auth JWT (`@nestjs/authentication`) + hash Argon2id
- Rate limit (`@nestjs/throttler`)
- Testes com Vitest (unit + e2e)

## Setup

1. Copie o ambiente e ajuste as variáveis:

```bash
cp .env.example .env
```

Gere uma chave HS256 com pelo menos 32 bytes:

```bash
openssl rand -base64 32
```

2. Instale dependências e suba o Postgres (host/porta/credenciais do `.env`).

```bash
npm install
npm run migration:run
npm run start:dev
```

A API sobe em `http://localhost:3000` (ou `PORT` do `.env`).

## Scripts

| Comando | Uso |
| --- | --- |
| `npm run start:dev` | API em watch |
| `npm run start:prod` | `node dist/main` (após `npm run build`) |
| `npm test` | Testes unitários |
| `npm run test:e2e` | E2e HTTP + Postgres (usa `.env.test`) |
| `npm run migration:run` | Aplica migrations |
| `npm run format` | Prettier em `src/` e `test/` |

## API (mapa)

Rotas públicas não exigem Bearer. As demais usam `Authorization: Bearer <accessToken>`.

| Método | Rota | Auth | Descrição |
| --- | --- | --- | --- |
| `POST` | `/users` | pública | Cadastro (+ cria carteira) |
| `POST` | `/users/sign-in` | pública | Login (access + refresh) |
| `POST` | `/users/token/refresh` | pública | Renova tokens (refresh no body) |
| `POST` | `/users/token/revoke` | pública | Revoga refresh (logout) |
| `POST` | `/users/password-recovery` | pública | Solicita PIN por e-mail |
| `POST` | `/users/password-reset` | pública | Redefine senha com PIN |
| `GET` | `/users/me` | Bearer | Usuário autenticado |
| `GET` | `/users/:id` | Bearer | Busca usuário |
| `GET` | `/transactions` | Bearer | Lista paginada |
| `POST` | `/transactions` | Bearer | Cria operação (`deposit`, `transfer`, `reverse_deposit`, `reverse_transfer`) |

Coleções Postman em `src/users/` e módulos relacionados, quando existirem.

## Testes

- Unitários: `npm test` (Vitest).
- E2e: `npm run test:e2e` com `.env.test` apontando para um banco Postgres de teste. O helper `test/create-test-app.ts` usa Argon2 de custo baixo e desliga o `ThrottlerGuard` para a suíte não bater no rate limit.

## Documentação

- [Arquitetura e decisões](docs/architecture.md)
- [Entidades do domínio](docs/entities.md)

Demo da aritmética de dinheiro (Number vs BigInt):

```bash
npx tsx scripts/demo-float-money-loss.ts
```
