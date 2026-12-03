# Users

Representa informações gerais de usuários, como name, email e password.

# Wallets

Representa informações gerais de uma carteira financeira de um usuário, como saldo (balance) e endereço (addressId), que é o identificador único da carteira, para a possibilidade de receber transferências de outras wallets.

Relacionamentos: uma wallet pertence a um usuário (user_id); uma wallet pode ter várias transactions

# Transactions

Representa transações realizadas em uma wallet, como depósito, reversão de depósito, transferência, e reversão de transferência, além do status da transação, que pode ser pending ou success. É uma entidade append-only, ou seja, independente da operação realizada, um registro nunca é removido, e sim adicionado, para ter todo o histórico do que aconteceu em uma wallet.

Relacionamentos: uma transaction pertence à uma wallet
