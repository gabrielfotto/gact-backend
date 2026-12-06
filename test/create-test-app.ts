import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { PasswordHasher } from '@nestjs/authentication'
import { ThrottlerGuard } from '@nestjs/throttler'
import { DataSource } from 'typeorm'
import { configureApp } from '../src/app.setup.js'
import { ObserveInstrument } from '../src/observe.js'
import {
	Argon2PasswordHasher,
	ARGON2ID_TEST_OPTIONS,
} from '../src/users/argon2-password-hasher.js'

export async function createTestApp(): Promise<INestApplication> {
	const { AppModule } = await import('../src/app.module.js')
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	})
		.overrideProvider(PasswordHasher)
		.useValue(new Argon2PasswordHasher(ARGON2ID_TEST_OPTIONS))
		.overrideProvider(ThrottlerGuard)
		.useValue({ canActivate: () => true })
		.compile()

	const app = moduleRef.createNestApplication({
		instrument: ObserveInstrument,
	})
	configureApp(app)
	await app.init()
	return app
}

export async function truncateDatabase(app: INestApplication): Promise<void> {
	const dataSource = app.get(DataSource)
	await dataSource.query(
		'TRUNCATE TABLE "refresh_tokens", "transactions", "wallets", "users" RESTART IDENTITY CASCADE',
	)
}
