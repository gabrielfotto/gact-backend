import { ConflictException } from '@nestjs/common'
import { PasswordHasher } from '@nestjs/authentication'
import { QueryFailedError } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateUserCommand, CreateUserHandler } from '../create-user.command.js'
import { CreateUserDto } from '../../../dtos/create-user.dto.js'
import { User } from '../../../users.entity.js'

describe('CreateUserHandler', () => {
	const passwordHasher = {
		hash: vi.fn(),
	}

	const users = {
		create: vi.fn(),
		save: vi.fn(),
	}

	let handler: CreateUserHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new CreateUserHandler(
			users as never,
			passwordHasher as unknown as PasswordHasher,
		)
	})

	it('hashes the password and returns a user response without the hash', async () => {
		const dto = Object.assign(new CreateUserDto(), {
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			password: 'SecurePass1!',
		})
		const createdAt = new Date('2026-01-01T00:00:00.000Z')
		passwordHasher.hash.mockResolvedValue('hashed-password')
		users.create.mockImplementation((value: Partial<User>) => value)
		users.save.mockResolvedValue({
			id: 'user-1',
			name: dto.name,
			email: dto.email,
			passwordHash: 'hashed-password',
			createdAt,
			updatedAt: createdAt,
		} satisfies User)

		const result = await handler.execute(new CreateUserCommand(dto))

		expect(passwordHasher.hash).toHaveBeenCalledWith('SecurePass1!')
		expect(users.save).toHaveBeenCalledWith({
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			passwordHash: 'hashed-password',
		})
		expect(result).toEqual({
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			createdAt,
		})
	})

	it('maps unique violations to ConflictException', async () => {
		const dto = Object.assign(new CreateUserDto(), {
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			password: 'SecurePass1!',
		})
		passwordHasher.hash.mockResolvedValue('hashed-password')
		users.create.mockImplementation((value: Partial<User>) => value)
		users.save.mockRejectedValue(
			new QueryFailedError('INSERT', [], { code: '23505' } as Error),
		)

		await expect(
			handler.execute(new CreateUserCommand(dto)),
		).rejects.toBeInstanceOf(ConflictException)
	})
})
