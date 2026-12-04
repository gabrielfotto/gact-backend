import type { INestApplication } from '@nestjs/common'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import type { App } from 'supertest/types.js'
import { DataSource } from 'typeorm'
import { createTestApp, truncateDatabase } from './create-test-app.js'

const PASSWORD = 'SecurePass1!'

type UserBody = {
	id: string
	name: string
	email: string
	passwordHash?: string
}

type TokenPair = {
	accessToken: string
	refreshToken: string
}

type TransactionBody = {
	id: string
	operation: string
	value: string
	walletBalanceBefore: string
	walletBalanceAfter: string
}

describe('Carteira (e2e)', () => {
	let app: INestApplication
	let http: App

	beforeAll(async () => {
		app = await createTestApp()
		http = app.getHttpServer()
	})

	beforeEach(async () => {
		await truncateDatabase(app)
	})

	afterAll(async () => {
		await app.close()
	})

	async function signUp(
		email: string,
		name = 'Ada Lovelace',
	): Promise<UserBody> {
		const response = await request(http)
			.post('/users')
			.send({ name, email, password: PASSWORD })
			.expect(201)
		return response.body as UserBody
	}

	async function signIn(email: string): Promise<TokenPair> {
		const response = await request(http)
			.post('/users/sign-in')
			.send({ email, password: PASSWORD })
			.expect(200)
		return response.body as TokenPair
	}

	function auth(tokens: TokenPair) {
		return { Authorization: `Bearer ${tokens.accessToken}` }
	}

	async function addressOf(userId: string): Promise<string> {
		const rows = (await app
			.get(DataSource)
			.query(
				'SELECT address_id AS "addressId" FROM wallets WHERE user_id = $1',
				[userId],
			)) as Array<{ addressId: string }>
		return rows[0]!.addressId
	}

	async function latestBalance(tokens: TokenPair): Promise<string> {
		const response = await request(http)
			.get('/transactions')
			.set(auth(tokens))
			.expect(200)
		const body = response.body as { items: TransactionBody[] }
		return body.items[0]!.walletBalanceAfter
	}

	it('cadastra usuário sem devolver passwordHash', async () => {
		const user = await signUp('ada@example.com')

		expect(user).toMatchObject({
			name: 'Ada Lovelace',
			email: 'ada@example.com',
		})
		expect(user.id).toEqual(expect.any(String))
		expect(user.passwordHash).toBeUndefined()
	})

	it('rejeita e-mail duplicado', async () => {
		await signUp('ada@example.com')

		await request(http)
			.post('/users')
			.send({
				name: 'Outra Ada',
				email: 'ada@example.com',
				password: PASSWORD,
			})
			.expect(409)
	})

	it('rejeita cadastro inválido', async () => {
		await request(http)
			.post('/users')
			.send({
				name: 'Ada',
				email: 'nao-e-email',
				password: PASSWORD,
			})
			.expect(400)

		await request(http)
			.post('/users')
			.send({
				name: 'Ada',
				email: 'ada@example.com',
				password: 'fraca',
			})
			.expect(400)
	})

	it('autentica e protege /users/me', async () => {
		const user = await signUp('ada@example.com')

		await request(http).get('/users/me').expect(401)

		await request(http)
			.post('/users/sign-in')
			.send({ email: 'ada@example.com', password: 'WrongPass1!' })
			.expect(401)

		const tokens = await signIn('ada@example.com')
		expect(tokens.accessToken).toEqual(expect.any(String))
		expect(tokens.refreshToken).toEqual(expect.any(String))

		const wallet = await request(http)
			.get('/wallets/me')
			.set(auth(tokens))
			.expect(200)
		expect(wallet.body).toMatchObject({
			userId: user.id,
			balance: '0.00',
			addressId: expect.any(String),
		})
		expect((wallet.body as { addressId: string }).addressId).toHaveLength(8)

		const me = await request(http)
			.get('/users/me')
			.set(auth(tokens))
			.expect(200)
		expect(me.body).toMatchObject({ id: user.id, email: 'ada@example.com' })
	})

	it('exige autenticação para criar transação', async () => {
		await request(http)
			.post('/transactions')
			.send({ operation: 'deposit', value: '10.00' })
			.expect(401)
	})

	it('deposita e rejeita value inválido', async () => {
		await signUp('ada@example.com')
		const tokens = await signIn('ada@example.com')

		const deposited = await request(http)
			.post('/transactions')
			.set(auth(tokens))
			.send({ operation: 'deposit', value: '100.00' })
			.expect(201)
		expect(deposited.body).toMatchObject({
			operation: 'deposited',
			value: '100.00',
			walletBalanceBefore: '0.00',
			walletBalanceAfter: '100.00',
		})

		await request(http)
			.post('/transactions')
			.set(auth(tokens))
			.send({ operation: 'deposit', value: '0' })
			.expect(400)

		await request(http)
			.post('/transactions')
			.set(auth(tokens))
			.send({ operation: 'deposit' })
			.expect(400)
	})

	it('transfere entre carteiras e recusa saldo insuficiente, autotransferência e destino inexistente', async () => {
		const sender = await signUp('ada@example.com', 'Ada')
		const receiver = await signUp('grace@example.com', 'Grace')
		const senderTokens = await signIn('ada@example.com')
		const receiverTokens = await signIn('grace@example.com')
		const destinationAddressId = await addressOf(receiver.id)
		const senderAddressId = await addressOf(sender.id)

		await request(http)
			.post('/transactions')
			.set(auth(senderTokens))
			.send({ operation: 'deposit', value: '100.00' })
			.expect(201)

		const transfer = await request(http)
			.post('/transactions')
			.set(auth(senderTokens))
			.send({
				operation: 'transfer',
				value: '25.50',
				destinationAddressId,
			})
			.expect(201)
		expect(transfer.body).toMatchObject({
			operation: 'transfer_sent',
			value: '25.50',
			walletBalanceAfter: '74.50',
		})

		const received = await request(http)
			.get('/transactions')
			.set(auth(receiverTokens))
			.expect(200)
		expect(received.body.items[0]).toMatchObject({
			operation: 'transfer_received',
			value: '25.50',
			walletBalanceAfter: '25.50',
		})

		await request(http)
			.post('/transactions')
			.set(auth(senderTokens))
			.send({
				operation: 'transfer',
				value: '1000.00',
				destinationAddressId,
			})
			.expect(400)
		expect(await latestBalance(senderTokens)).toBe('74.50')
		expect(await latestBalance(receiverTokens)).toBe('25.50')

		await request(http)
			.post('/transactions')
			.set(auth(senderTokens))
			.send({
				operation: 'transfer',
				value: '1.00',
				destinationAddressId: senderAddressId,
			})
			.expect(400)

		await request(http)
			.post('/transactions')
			.set(auth(senderTokens))
			.send({
				operation: 'transfer',
				value: '1.00',
				destinationAddressId: 'ZZZZZZZZ',
			})
			.expect(404)
	})

	it('estorna depósito uma única vez', async () => {
		await signUp('ada@example.com')
		const tokens = await signIn('ada@example.com')

		const deposited = await request(http)
			.post('/transactions')
			.set(auth(tokens))
			.send({ operation: 'deposit', value: '100.00' })
			.expect(201)

		const reversed = await request(http)
			.post('/transactions')
			.set(auth(tokens))
			.send({
				operation: 'reverse_deposit',
				originalTransactionId: deposited.body.id,
			})
			.expect(201)
		expect(reversed.body).toMatchObject({
			operation: 'deposit_reversed',
			value: '100.00',
			walletBalanceBefore: '100.00',
			walletBalanceAfter: '0.00',
		})

		await request(http)
			.post('/transactions')
			.set(auth(tokens))
			.send({
				operation: 'reverse_deposit',
				originalTransactionId: deposited.body.id,
			})
			.expect(409)
	})

	it('estorna transferência nas duas carteiras', async () => {
		const receiver = await signUp('grace@example.com', 'Grace')
		await signUp('ada@example.com', 'Ada')
		const senderTokens = await signIn('ada@example.com')
		const receiverTokens = await signIn('grace@example.com')

		await request(http)
			.post('/transactions')
			.set(auth(senderTokens))
			.send({ operation: 'deposit', value: '100.00' })
			.expect(201)

		const transfer = await request(http)
			.post('/transactions')
			.set(auth(senderTokens))
			.send({
				operation: 'transfer',
				value: '25.50',
				destinationAddressId: await addressOf(receiver.id),
			})
			.expect(201)

		const reversed = await request(http)
			.post('/transactions')
			.set(auth(senderTokens))
			.send({
				operation: 'reverse_transfer',
				originalTransactionId: transfer.body.id,
			})
			.expect(201)
		expect(reversed.body).toMatchObject({
			operation: 'transfer_reversed',
			value: '25.50',
			walletBalanceAfter: '100.00',
		})
		expect(await latestBalance(receiverTokens)).toBe('0.00')
	})

	it('pagina transações por cursor', async () => {
		await signUp('ada@example.com')
		const tokens = await signIn('ada@example.com')

		const first = await request(http)
			.post('/transactions')
			.set(auth(tokens))
			.send({ operation: 'deposit', value: '10.00' })
			.expect(201)
		const second = await request(http)
			.post('/transactions')
			.set(auth(tokens))
			.send({ operation: 'deposit', value: '20.00' })
			.expect(201)

		const page = await request(http)
			.get('/transactions')
			.query({ limit: 1 })
			.set(auth(tokens))
			.expect(200)

		expect(page.body.items).toHaveLength(1)
		expect(page.body.items[0].id).toBe(second.body.id)
		expect(page.body.nextCursor).toBe(second.body.id)

		const next = await request(http)
			.get('/transactions')
			.query({ limit: 1, cursor: page.body.nextCursor })
			.set(auth(tokens))
			.expect(200)

		expect(next.body.items).toHaveLength(1)
		expect(next.body.items[0].id).toBe(first.body.id)
		expect(next.body.items[0].id).not.toBe(page.body.items[0].id)
	})
})
