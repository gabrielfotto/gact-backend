# Arquitetura

Visão das decisões de desenho da API de carteira. Modelo de dados: [entities.md](entities.md).

## Módulos

| Módulo | Responsabilidade |
| --- | --- |
| `UsersModule` | Cadastro, sign-in, tokens, recuperação de senha |
| `WalletsModule` | Carteira 1:1 com usuário; `GET /wallets/me`; `addressId` para receber transferências |
| `TransactionsModule` | Criação e listagem via CQRS |
| `RateLimitModule` | Throttler global (após `AuthenticationModule`) |
| Shared | TypeORM/migrations, filtro de exceções, e-mail SES |

Fluxo HTTP: controller → `CommandBus` / `QueryBus` → handler → repositório / `EntityManager`.

## Autenticação

- Access JWT + refresh rotativo (`@nestjs/authentication` `TokenService`).
- Transporte: cookies **httpOnly** (`gact_access_token` / `gact_refresh_token`; em prod `__Host-gact_*` + `SameSite=Strict` + `Secure`); o JSON de login/refresh devolve só `{ expiresIn }`. Em dev/test: `SameSite=Lax` sem `Secure`/`__Host-`.
- Guard global: rotas sem `@Public()` leem o access no cookie (Bearer não autentica).
- Hash de senha: **Argon2id** (`Argon2PasswordHasher`), não o scrypt padrão do pacote.
- `POST /users/token/refresh` e `revoke` são `@Public()`: o access pode ter expirado; a credencial é o **refresh no cookie**.
- CORS com `credentials: true`; mutações com `Origin` fora da allowlist recebem 403 (defesa em profundidade junto do Strict).
- Público em produção: `https://gact.ottodev.me/api` (mesmo host do front; Traefik `PathPrefix` + `StripPrefix`).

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
- **Argon2id** para hash das senhas.
- **Rate limit**: 100 req/min por tracker (`user:{id}` ou `ip:{ip}`); rotas públicas de auth com teto de 10/min.
- **CORS** por `NODE_ENV`: development/test → localhost/127.0.0.1; production → `https://gact.ottodev.me`.

## Qualidade e diferenciais

Já no projeto: Postgres via Docker Compose, testes unitários (`npm test`), integração HTTP+Postgres (`npm run test:integration`), documentação (README + este arquivo + [entities.md](entities.md)), NestJS Observe (`src/observe.ts`, ligado só em `NODE_ENV=production`; `npx @nestjs/observe link` grava as chaves no `.env`). Detalhes de comandos no [README](../README.md).
