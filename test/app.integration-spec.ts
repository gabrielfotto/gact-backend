import type { INestApplication } from '@nestjs/common'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import request from 'supertest'
import { createTestApp, truncateDatabase } from './create-test-app.js'

describe('AppController (integração)', () => {
	let app: INestApplication

	beforeAll(async () => {
		app = await createTestApp()
	})

	beforeEach(async () => {
		await truncateDatabase(app)
	})

	afterAll(async () => {
		await app.close()
	})

	it('GET / retorna Hello World', () => {
		return request(app.getHttpServer())
			.get('/')
			.expect(200)
			.expect('Hello World!')
	})
})
