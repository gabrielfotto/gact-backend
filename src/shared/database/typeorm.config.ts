import path from 'node:path'
import type { DataSourceOptions } from 'typeorm'
import { Transaction } from '../../transactions/transactions.entity.js'
import { RefreshTokenEntity } from '../../users/refresh-token.entity.js'
import { User } from '../../users/users.entity.js'
import { Wallet } from '../../wallets/wallets.entity.js'

export type PostgresEnv = {
	host: string
	port: number
	username: string
	password: string
	database: string
}

/** Opções TypeORM compartilhadas entre AppModule e CLI de migrations. */
export function buildTypeOrmOptions(env: PostgresEnv): DataSourceOptions {
	return {
		type: 'postgres',
		host: env.host,
		port: env.port,
		username: env.username,
		password: env.password,
		database: env.database,
		synchronize: false,
		entities: [User, Wallet, Transaction, RefreshTokenEntity],
		migrations: [path.join(import.meta.dirname, 'migrations', '*.{ts,js}')],
		migrationsRun: true,
	}
}
