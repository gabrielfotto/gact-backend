import { NotFoundException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetUserHandler, GetUserQuery } from '../get-user.query.js'

describe('GetUserHandler', () => {
	const users = {
		findOne: vi.fn(),
	}

	let handler: GetUserHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new GetUserHandler(users as never)
	})

	it('returns user response dto fields', async () => {
		const createdAt = new Date('2026-01-01T00:00:00.000Z')
		users.findOne.mockResolvedValue({
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			createdAt,
		})

		await expect(handler.execute(new GetUserQuery('user-1'))).resolves.toEqual({
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			createdAt,
		})
		expect(users.findOne).toHaveBeenCalledWith({
			where: { id: 'user-1' },
			select: { id: true, name: true, email: true, createdAt: true },
		})
	})

	it('throws NotFoundException when the user does not exist', async () => {
		users.findOne.mockResolvedValue(null)

		await expect(
			handler.execute(new GetUserQuery('missing')),
		).rejects.toBeInstanceOf(NotFoundException)
	})
})
