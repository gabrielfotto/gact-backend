import 'reflect-metadata'
import 'dotenv/config'
import { DataSource } from 'typeorm'
import { buildTypeOrmOptions } from './typeorm.config.js'

function requireEnv(name: string): string {
	const value = process.env[name]
	if (!value) {
		throw new Error(`Missing required environment variable: ${name}`)
	}
	return value
}

export default new DataSource(
	buildTypeOrmOptions({
		host: requireEnv('POSTGRES_HOST'),
		port: Number(process.env.POSTGRES_PORT ?? '5432'),
		username: requireEnv('POSTGRES_USER'),
		password: requireEnv('POSTGRES_PASSWORD'),
		database: requireEnv('POSTGRES_DB'),
	}),
)
