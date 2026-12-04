import { NotFoundException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetUserHandler, GetUserQuery } from '../get-user.query.js'

describe('GetUserHandler', () => {
	const users = {
		findById: vi.fn(),
	}

	let handler: GetUserHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new GetUserHandler(users as never)
	})

	it('retorna os campos do dto de resposta do usuário', async () => {
		const createdAt = new Date('2026-01-01T00:00:00.000Z')
		users.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			emailTwoFactorEnabled: false,
			createdAt,
		})

		await expect(handler.execute(new GetUserQuery('user-1'))).resolves.toEqual({
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			emailTwoFactorEnabled: false,
			createdAt,
		})
		expect(users.findById).toHaveBeenCalledWith('user-1')
	})

	it('lança NotFoundException quando o usuário não existe', async () => {
		users.findById.mockResolvedValue(null)

		await expect(
			handler.execute(new GetUserQuery('missing')),
		).rejects.toBeInstanceOf(NotFoundException)
	})
})
