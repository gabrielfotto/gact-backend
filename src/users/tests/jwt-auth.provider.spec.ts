import { beforeEach, describe, expect, it, vi } from 'vitest'
import { JwtAuth } from '../jwt-auth.provider.js'

describe('JwtAuth', () => {
	const users = {
		findOne: vi.fn(),
	}
	const registry = {
		registerProvider: vi.fn(),
	}

	let provider: JwtAuth

	beforeEach(() => {
		vi.clearAllMocks()
		provider = new JwtAuth(users as never, registry as never)
	})

	it('registers itself with the authentication registry', () => {
		expect(registry.registerProvider).toHaveBeenCalledWith(provider, {
			order: 1,
		})
	})

	it('loads the user by sub without the password hash', async () => {
		const user = {
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			createdAt: new Date(),
			updatedAt: new Date(),
		}
		users.findOne.mockResolvedValue(user)

		await expect(
			(
				provider as unknown as {
					validate: (claims: { sub?: string }) => Promise<unknown>
				}
			).validate({ sub: 'user-1' }),
		).resolves.toEqual(user)
		expect(users.findOne).toHaveBeenCalledWith({
			where: { id: 'user-1' },
			select: {
				id: true,
				name: true,
				email: true,
				createdAt: true,
				updatedAt: true,
			},
		})
	})

	it('returns null when sub is missing', async () => {
		await expect(
			(
				provider as unknown as {
					validate: (claims: { sub?: string }) => Promise<unknown>
				}
			).validate({}),
		).resolves.toBeNull()
		expect(users.findOne).not.toHaveBeenCalled()
	})
})
