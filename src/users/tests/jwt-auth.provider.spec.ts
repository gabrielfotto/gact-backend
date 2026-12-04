import { beforeEach, describe, expect, it, vi } from 'vitest'
import { JwtAuth } from '../jwt-auth.provider.js'

describe('JwtAuth', () => {
	const users = {
		findById: vi.fn(),
	}
	const registry = {
		registerProvider: vi.fn(),
	}

	let provider: JwtAuth

	beforeEach(() => {
		vi.clearAllMocks()
		provider = new JwtAuth(users as never, registry as never)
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
})
