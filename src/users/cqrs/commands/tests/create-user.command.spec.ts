import { ConflictException } from '@nestjs/common'
import { PasswordHasher } from '@nestjs/authentication'
import { QueryFailedError } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateUserDto } from '../../../dtos/create-user.dto.js'
import { User } from '../../../users.entity.js'
import { Wallet } from '../../../../wallets/wallets.entity.js'
import { CreateUserCommand, CreateUserHandler } from '../create-user.command.js'

describe('CreateUserHandler', () => {
	const passwordHasher = {
		hash: vi.fn(),
	}

	const users = {
		create: vi.fn(),
		save: vi.fn(),
	}

	const wallets = {
		create: vi.fn(),
		save: vi.fn(),
	}

	const manager = {
		getRepository: vi.fn((entity: unknown) => {
			if (entity === User) return users
			if (entity === Wallet) return wallets
			throw new Error(`Unexpected repository: ${String(entity)}`)
		}),
	}

	const dataSource = {
		transaction: vi.fn(async (fn: (m: typeof manager) => Promise<unknown>) =>
			fn(manager),
		),
	}

	let handler: CreateUserHandler

	beforeEach(() => {
		vi.clearAllMocks()
		users.create.mockImplementation((value: Partial<User>) => value)
		wallets.create.mockImplementation((value: Partial<Wallet>) => value)
		wallets.save.mockImplementation(async (value: Partial<Wallet>) => ({
			id: 'wallet-1',
			...value,
		}))
		handler = new CreateUserHandler(
			dataSource as never,
			passwordHasher as unknown as PasswordHasher,
		)
	})

	it('hashes the password, creates user and wallet in one transaction', async () => {
		const dto = Object.assign(new CreateUserDto(), {
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			password: 'SecurePass1!',
		})
		const createdAt = new Date('2026-01-01T00:00:00.000Z')
		passwordHasher.hash.mockResolvedValue('hashed-password')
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
		expect(dataSource.transaction).toHaveBeenCalledOnce()
		expect(users.save).toHaveBeenCalledWith({
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			passwordHash: 'hashed-password',
		})
		expect(wallets.save).toHaveBeenCalledWith(
			expect.objectContaining({
				userId: 'user-1',
				balance: '0.00',
				addressId: expect.stringMatching(
					/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/,
				),
			}),
		)
		expect(result).toEqual({
			id: 'user-1',
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			createdAt,
		})
	})

	it('retries wallet save when address_id collides', async () => {
		const dto = Object.assign(new CreateUserDto(), {
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			password: 'SecurePass1!',
		})
		passwordHasher.hash.mockResolvedValue('hashed-password')
		users.save.mockResolvedValue({
			id: 'user-1',
			name: dto.name,
			email: dto.email,
			passwordHash: 'hashed-password',
			createdAt: new Date(),
			updatedAt: new Date(),
		} satisfies User)

		wallets.save
			.mockRejectedValueOnce(
				new QueryFailedError('INSERT', [], {
					code: '23505',
					constraint: 'UQ_wallets_address_id',
					detail: 'Key (address_id)=(AAAAAAA2) already exists.',
				} as Error),
			)
			.mockResolvedValueOnce({
				id: 'wallet-1',
				userId: 'user-1',
				addressId: '7K2M9XQH',
				balance: '0.00',
			})

		await expect(
			handler.execute(new CreateUserCommand(dto)),
		).resolves.toMatchObject({ id: 'user-1' })
		expect(wallets.save).toHaveBeenCalledTimes(2)
	})

	it('maps unique email violations to ConflictException', async () => {
		const dto = Object.assign(new CreateUserDto(), {
			name: 'Ada Lovelace',
			email: 'ada@example.com',
			password: 'SecurePass1!',
		})
		passwordHasher.hash.mockResolvedValue('hashed-password')
		users.save.mockRejectedValue(
			new QueryFailedError('INSERT', [], {
				code: '23505',
				constraint: 'UQ_users_email',
				detail: 'Key (email)=(ada@example.com) already exists.',
			} as Error),
		)

		await expect(
			handler.execute(new CreateUserCommand(dto)),
		).rejects.toBeInstanceOf(ConflictException)
		expect(wallets.save).not.toHaveBeenCalled()
	})
})
