import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { PasswordHasher } from '@nestjs/authentication'
import { DataSource } from 'typeorm'
import { configureApp } from '../src/app.setup.js'

export async function createTestApp(): Promise<INestApplication> {
	const { AppModule } = await import('../src/app.module.js')
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	})
		.overrideProvider(PasswordHasher)
		.useValue(new PasswordHasher({ logN: 10 }))
		.compile()

	const app = moduleRef.createNestApplication()
	configureApp(app)
	await app.init()
	return app
}

export async function truncateDatabase(app: INestApplication): Promise<void> {
	const dataSource = app.get(DataSource)
	await dataSource.query(
		'TRUNCATE TABLE "transactions", "wallets", "users" RESTART IDENTITY CASCADE',
	)
}
