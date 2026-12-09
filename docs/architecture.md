# Arquitetura

Visão das decisões de desenho da API de carteira. Modelo de dados: [entities.md](entities.md).

## Módulos

| Módulo | Responsabilidade |
| --- | --- |
| `UsersModule` | Cadastro, sign-in, tokens, recuperação de senha, 2FA por e-mail |
| `WalletsModule` | Carteira 1:1 com usuário; `GET /wallets/me`; `addressId` para receber transferências |
| `TransactionsModule` | Criação e listagem via CQRS |
| `RateLimitModule` | Throttler global (após `AuthenticationModule`) |
| Shared | TypeORM/migrations, filtro de exceções, e-mail SES, `CacheProviderPort` (+ `MemoryCacheAdapter`) |

Fluxo HTTP: controller → `CommandBus` / `QueryBus` → handler → repositório / `EntityManager`.

## CQRS e o ledger

- **CQRS**: escrita e leitura em handlers separados (`CommandBus` / `QueryBus`). Facilita locks e regras de negócio nas writes sem misturar com listagens.
- **Ledger append-only** (`transactions`): cada operação vira um evento imutável; o saldo da carteira é o estado materializado atualizado na mesma transação SQL.
- Isso se aproxima de um log de eventos, **sem** Event Sourcing “puro” (sem replay de stream, sem projections assíncronas, sem aggregate só por eventos). Estorno = novo registro ligado ao original.

## Autenticação

- Access JWT + refresh rotativo (`@nestjs/authentication` `TokenService`).
- Transporte: cookies **httpOnly** (`gact_access_token` / `gact_refresh_token`; em prod `__Host-gact_*` + `SameSite=Strict` + `Secure`); o JSON de login/refresh devolve só `{ expiresIn }`. Em dev/test: `SameSite=Lax` sem `Secure`/`__Host-`.
- Guard global: rotas sem `@Public()` leem o access no cookie (Bearer não autentica).
- `POST /users/token/refresh` e `revoke` são `@Public()`: o access pode ter expirado; a credencial é o **refresh no cookie**.
- 2FA por e-mail: challenge/PIN em cache via `CacheProviderPort` (também usado na recovery de senha; adapter em memória por padrão).
- Público em produção: `https://gact.portfolio.ottodev.me/api` (mesmo host do front; Traefik `PathPrefix` + `StripPrefix`). Host legado `gact.ottodev.me` ainda aceito temporariamente.

## Transações

Ledger **append-only**: nunca apaga linhas; estorno cria novo registro ligado ao original.

Operações da API (`deposit`, `transfer`, `reverse_deposit`, `reverse_transfer`) mapeiam para eventos do ledger (`deposited`, `transfer_sent`, …) — ver [entities.md](entities.md).

Concorrência: carteiras são obtidas com **lock pessimista** (`FOR UPDATE`) dentro da transação SQL; em transferência, locks em ordem estável de id para evitar deadlock.

```mermaid
flowchart LR
  Client[Client] --> Controller[TransactionsController]
  Controller --> Handler[CreateTransactionHandler]
  Handler --> Lock[Lock wallet FOR UPDATE]
  Lock --> Money[money.ts BigInt]
  Money --> Persist[Update balance + insert ledger]
```

## Dinheiro

| Camada | Representação |
| --- | --- |
| Postgres | `numeric(18, 2)` — decimal exato |
| TypeORM / API | `string` (ex.: `"10.50"`) |
| Aritmética | centavos em `BigInt` (`src/transactions/money.ts`) |

Evita IEEE 754 (`Number`): em saldos grandes ou somas repetidas, float pode engolir centavos. Persistência continua em reais com 2 casas; só o cálculo usa centavos.

## Segurança

- **Senha** (cadastro e reset): mínimo 12 caracteres, com letra maiúscula, minúscula, número e caractere especial (`PASSWORD_PATTERN` em `src/users/dtos/password.constraints.ts`).
- **Argon2id** (`Argon2PasswordHasher`) para hash das senhas — não o scrypt padrão do pacote de auth.
- **Rate limit**: 100 req/min por tracker (`user:{id}` ou `ip:{ip}`); rotas públicas de auth com teto de 10/min.
- **CORS** com `credentials: true`; allowlist por `NODE_ENV` (dev/test → localhost/127.0.0.1; production → `https://gact.portfolio.ottodev.me`, + legado `https://gact.ottodev.me` a remover).
- **CSRF**: `SameSite=Strict` no cookie (prod) + mutações com `Origin` fora da allowlist recebem 403 (defesa em profundidade).

## Docker

Postgres via Docker Compose para desenvolvimento e integração. Em produção: stack Swarm + Traefik (`infra/docker/swarm/stacks/app_backend.yaml`).

## Testes

- Unitários: `npm test`
- Integração HTTP + Postgres: `npm run test:integration`

Detalhes de comandos no [README](../README.md).

## Observabilidade

NestJS Observe (`src/observe.ts`), ligado só em `NODE_ENV=production`. `npx @nestjs/observe link` grava as chaves no `.env`.
