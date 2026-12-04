import { ConflictException } from '@nestjs/common'
import { PasswordHasher } from '@nestjs/authentication'
import { QueryFailedError } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WalletRepository } from '../../../../wallets/wallets.repository.js'
import { CreateUserDto } from '../../../dtos/create-user.dto.js'
import { User } from '../../../users.entity.js'
import { UserRepository } from '../../../users.repository.js'
import { CreateUserCommand, CreateUserHandler } from '../create-user.command.js'

describe('CreateUserHandler', () => {
	const passwordHasher = {
		hash: vi.fn(),
	}

	const users = {
		insert: vi.fn(),
	}

	const wallets = {
		createWithUniqueAddress: vi.fn(),
	}

	const manager = {}

	const dataSource = {
		transaction: vi.fn(async (fn: (m: typeof manager) => Promise<unknown>) =>
			fn(manager),
		),
	}

	let handler: CreateUserHandler

	beforeEach(() => {
		vi.clearAllMocks()
		wallets.createWithUniqueAddress.mockResolvedValue({
			id: 'wallet-1',
			userId: 'user-1',
			addressId: '7K2M9XQH',
			balance: '0.00',
		})
		handler = new CreateUserHandler(
			dataSource as never,
			users as unknown as UserRepository,
			wallets as unknown as WalletRepository,
			passwordHasher as unknown as PasswordHasher,
		)
	})

	it('faz hash da senha e cria usuário e carteira na mesma transação', async () => {
		const dto = Object.assign(new CreateUserDto(), {
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			password: 'SecurePass1!',
		})
		const createdAt = new Date('2026-01-01T00:00:00.000Z')
		passwordHasher.hash.mockResolvedValue('hashed-password')
		users.insert.mockResolvedValue({
			id: 'user-1',
			name: dto.name,
			email: dto.email,
			passwordHash: 'hashed-password',
			emailTwoFactorEnabled: false,
			createdAt,
			updatedAt: createdAt,
		} satisfies User)

		const result = await handler.execute(new CreateUserCommand(dto))

		expect(passwordHasher.hash).toHaveBeenCalledWith('SecurePass1!')
		expect(dataSource.transaction).toHaveBeenCalledOnce()
		expect(users.insert).toHaveBeenCalledWith(manager, {
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			passwordHash: 'hashed-password',
		})
		expect(wallets.createWithUniqueAddress).toHaveBeenCalledWith(
			manager,
			'user-1',
		)
		expect(result).toEqual({
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			emailTwoFactorEnabled: false,
			createdAt,
		})
	})

	it('mapeia violação de e-mail único para ConflictException', async () => {
		const dto = Object.assign(new CreateUserDto(), {
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			password: 'SecurePass1!',
		})
		passwordHasher.hash.mockResolvedValue('hashed-password')
		users.insert.mockRejectedValue(
			new QueryFailedError('INSERT', [], {
				code: '23505',
				constraint: 'UQ_users_email',
				detail: 'Key (email)=(ada@example.com) already exists.',
			} as Error),
		)

		await expect(
			handler.execute(new CreateUserCommand(dto)),
		).rejects.toBeInstanceOf(ConflictException)
		expect(wallets.createWithUniqueAddress).not.toHaveBeenCalled()
	})
})
