import { beforeEach, describe, expect, it, vi } from 'vitest'
import { JwtAuth } from '../jwt-auth.provider.js'

describe('JwtAuth', () => {
	const users = {
		findById: vi.fn(),
	}
	const registry = {
		registerProvider: vi.fn(),
	}
	const authCookies = {
		accessCookieName: 'gact_access_token',
	}
	const options = {
		accessToken: {
			key: 'change-me-to-a-long-random-secret-key!!',
			ttl: '15m',
		},
	}

	let provider: JwtAuth

	beforeEach(() => {
		vi.clearAllMocks()
		provider = new JwtAuth(
			users as never,
			authCookies as never,
			registry as never,
			options as never,
		)
	})

	it('se registra no authentication registry', () => {
		expect(registry.registerProvider).toHaveBeenCalledWith(provider, {
			order: 1,
		})
	})

	it('carrega o usuário pelo sub sem o password hash', async () => {
		const user = {
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			createdAt: new Date(),
			updatedAt: new Date(),
		}
		users.findById.mockResolvedValue(user)

		await expect(
			(
				provider as unknown as {
					validate: (claims: { sub?: string }) => Promise<unknown>
				}
			).validate({ sub: 'user-1' }),
		).resolves.toEqual(user)
		expect(users.findById).toHaveBeenCalledWith('user-1')
	})

	it('retorna null quando sub está ausente', async () => {
		await expect(
			(
				provider as unknown as {
					validate: (claims: { sub?: string }) => Promise<unknown>
				}
			).validate({}),
		).resolves.toBeNull()
		expect(users.findById).not.toHaveBeenCalled()
	})

	it('ignora request sem cookie de access', async () => {
		const context = {
			switchToHttp: () => ({
				getRequest: () => ({ headers: {} }),
			}),
			getType: () => 'http',
			getArgs: () => [],
			getArgByIndex: () => undefined,
			switchToRpc: () => ({}),
			switchToWs: () => ({}),
			getClass: () => undefined,
			getHandler: () => undefined,
		}

		await expect(
			provider.authenticate(context as never),
		).resolves.toBeNull()
	})
})
