import { Controller, Get, Module, type INestApplication } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

@Controller()
class StubController {
	@Get()
	hello(): string {
		return 'ok'
	}
}

@Module({
	imports: [
		ThrottlerModule.forRoot({
			throttlers: [{ name: 'default', ttl: 60_000, limit: 1 }],
		}),
	],
	controllers: [StubController],
	providers: [
		ThrottlerGuard,
		{ provide: APP_GUARD, useExisting: ThrottlerGuard },
	],
})
class RateLimitStubModule {}

describe('RateLimitModule', () => {
	let app: INestApplication

	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [RateLimitStubModule],
		}).compile()

		app = moduleRef.createNestApplication()
		await app.init()
	})

	afterAll(async () => {
		await app.close()
	})

	it('retorna 429 com Retry-After após exceder o limite', async () => {
		await request(app.getHttpServer()).get('/').expect(200)

		const blocked = await request(app.getHttpServer()).get('/').expect(429)

		expect(blocked.headers['retry-after']).toBeDefined()
	})
})
