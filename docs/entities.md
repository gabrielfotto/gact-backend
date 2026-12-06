# Entidades do domínio

Visão geral das entidades de negócio e de como elas se relacionam. Decisões de arquitetura (auth, CQRS, locks, dinheiro, segurança): [architecture.md](architecture.md).

Valores monetários (`balance`, `value`, saldos before/after) são `numeric(18, 2)` no Postgres e `string` na aplicação; a aritmética usa centavos em `BigInt` (`src/transactions/money.ts`).

O histórico em `Transaction` é um **ledger append-only** (eventos imutáveis + saldo materializado em `Wallet`). Não é Event Sourcing completo: não há replay de stream nem projections assíncronas — ver [architecture.md](architecture.md#cqrs-e-o-ledger).

```mermaid
erDiagram
  User ||--|| Wallet : possui
  Wallet ||--o{ Transaction : registra

  User {
    uuidv7 id PK
    string name
    string email UK
    string password_hash
    boolean email_two_factor_enabled
  }

  Wallet {
    uuidv7 id PK
    numeric balance
    string address_id UK
    uuid user_id FK
  }

  Transaction {
    uuidv7 id PK
    enum status
    enum operation
    numeric value
    numeric wallet_balance_before
    numeric wallet_balance_after
    uuid wallet_id FK
    uuid source_wallet_id FK
    uuid original_transaction_id FK
    uuid related_transaction_id
  }
```

---

## User

Dados de acesso e identificação do usuário.

| Campo                   | Tipo          | Descrição                                      |
| ----------------------- | ------------- | ---------------------------------------------- |
| `id`                    | `uuid`        | Identificador (`uuidv7()`)                     |
| `name`                  | `string`      | Nome                                           |
| `email`                 | `string`      | E-mail único                                   |
| `passwordHash`          | `string`      | Hash da senha (`password_hash`)                |
| `emailTwoFactorEnabled` | `boolean`     | 2FA por e-mail ligado (`email_two_factor_enabled`) |
| `createdAt`             | `timestamptz` | Criação                                        |
| `updatedAt`             | `timestamptz` | Última atualização                             |

**Relacionamentos**

- `1:1` com `Wallet` — cada usuário possui no máximo uma carteira

---

## Wallet

Carteira financeira vinculada a um usuário. O `addressId` identifica a carteira para receber transferências (código curto compartilhável).

| Campo       | Tipo          | Descrição                                 |
| ----------- | ------------- | ----------------------------------------- |
| `id`        | `uuid`        | Identificador (`uuidv7()`)                |
| `balance`   | `numeric`     | Saldo atual                               |
| `addressId` | `string`      | Código único de 8 chars (`address_id`), ex.: `7K2M9XQH` |
| `userId`    | `uuid`        | Usuário dono (`user_id`, único)           |
| `createdAt` | `timestamptz` | Criação                                   |
| `updatedAt` | `timestamptz` | Última atualização                        |

**Relacionamentos**

- `1:1` com `User` — pertence a exatamente um usuário
- `1:N` com `Transaction` — pode ter várias transações

---

## Transaction

Registro append-only do histórico de uma carteira. Operações nunca removem linhas: novos registros documentam depósitos, reversões e transferências enviadas ou recebidas.

| Campo                   | Tipo          | Descrição                                                              |
| ----------------------- | ------------- | ---------------------------------------------------------------------- |
| `id`                    | `uuid`        | Identificador (`uuidv7()`)                                             |
| `status`                | `enum`        | Situação da transação                                                  |
| `operation`             | `enum`        | Tipo de operação                                                       |
| `value`                 | `numeric`     | Valor da operação                                                      |
| `walletBalanceBefore`   | `numeric`     | Saldo da wallet antes da operação (`wallet_balance_before`)            |
| `walletBalanceAfter`    | `numeric`     | Saldo da wallet depois da operação (`wallet_balance_after`)            |
| `walletId`              | `uuid`        | Carteira dona do registro (`wallet_id`)                                |
| `sourceWalletId`        | `uuid?`       | Carteira de origem em `transfer_received` (opcional)                   |
| `originalTransactionId` | `uuid?`       | Transaction estornada (`original_transaction_id`, em `*_reversed`)     |
| `relatedTransactionId`  | `uuid?`       | Pareia transações de uma transferência/reversão (`related_transaction_id`) |
| `createdAt`             | `timestamptz` | Criação                                                                |
| `updatedAt`             | `timestamptz` | Última atualização                                                     |

### Status

| Valor     | Significado      |
| --------- | ---------------- |
| `pending` | Em processamento |
| `success` | Concluída        |

### Operações (ledger — evento no passado)

| Valor               | Significado                                         |
| ------------------- | --------------------------------------------------- |
| `deposited`         | Depósito efetuado                                   |
| `deposit_reversed`  | Depósito estornado                                  |
| `transfer_sent`     | Transferência enviada                               |
| `transfer_received` | Transferência recebida (criada pelo sistema)        |
| `transfer_reversed` | Transferência estornada (sender credita; dest debita) |

A API de criação usa ações no presente (`deposit`, `reverse_deposit`, `transfer`, `reverse_transfer`), mapeadas para esses eventos via `toLedgerOperation`.

**Relacionamentos**

- `N:1` com `Wallet` (`walletId`) — carteira dona do registro
- `N:1` opcional com `Wallet` (`sourceWalletId`) — origem de um `transfer_received`
- `N:1` opcional com `Transaction` (`originalTransactionId`) — lançamento original em reversões
