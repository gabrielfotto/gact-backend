import { UnauthorizedException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { hashPin } from '../../../password-reset.cache.js'
import { ResetPasswordDto } from '../../../dtos/reset-password.dto.js'
import {
	ResetPasswordCommand,
	ResetPasswordHandler,
} from '../reset-password.command.js'

describe('ResetPasswordHandler', () => {
	const users = {
		updatePasswordHashByEmail: vi.fn(),
	}
	const cache = {
		get: vi.fn(),
		set: vi.fn(),
		del: vi.fn(),
	}
	const passwordHasher = {
		hash: vi.fn(),
	}
	const config = {
		get: vi.fn((key: string) => {
			if (key === 'PASSWORD_RESET_MAX_ATTEMPTS') return 5
			if (key === 'PASSWORD_RESET_PIN_TTL_MS') return 600_000
			return undefined
		}),
	}

	let handler: ResetPasswordHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new ResetPasswordHandler(
			users as never,
			cache as never,
			passwordHasher as never,
			config as never,
		)
	})

	function dto(overrides: Partial<ResetPasswordDto> = {}) {
		return Object.assign(new ResetPasswordDto(), {
			email: 'ada@example.com',
			pin: '123456',
			password: 'SecurePass1!',
			...overrides,
		})
	}

	it('updates the password and clears the cache for a valid pin', async () => {
		cache.get.mockResolvedValue({
			pinHash: hashPin('123456'),
			attempts: 0,
		})
		passwordHasher.hash.mockResolvedValue('new-hash')
		users.updatePasswordHashByEmail.mockResolvedValue(1)

		await expect(
			handler.execute(new ResetPasswordCommand(dto())),
		).resolves.toBeUndefined()

		expect(passwordHasher.hash).toHaveBeenCalledWith('SecurePass1!')
		expect(users.updatePasswordHashByEmail).toHaveBeenCalledWith(
			'ada@example.com',
			'new-hash',
		)
		expect(cache.del).toHaveBeenCalledWith('password-reset:ada@example.com')
	})

	it('rejects an expired or missing pin', async () => {
		cache.get.mockResolvedValue(undefined)

		await expect(
			handler.execute(new ResetPasswordCommand(dto())),
		).rejects.toBeInstanceOf(UnauthorizedException)
		expect(users.updatePasswordHashByEmail).not.toHaveBeenCalled()
	})

	it('increments attempts on a wrong pin', async () => {
		cache.get.mockResolvedValue({
			pinHash: hashPin('000000'),
			attempts: 1,
		})

		await expect(
			handler.execute(new ResetPasswordCommand(dto({ pin: '123456' }))),
		).rejects.toBeInstanceOf(UnauthorizedException)

		expect(cache.set).toHaveBeenCalledWith(
			'password-reset:ada@example.com',
			{ pinHash: hashPin('000000'), attempts: 2 },
			600_000,
		)
		expect(cache.del).not.toHaveBeenCalled()
	})

	it('clears the cache when max attempts are reached', async () => {
		cache.get.mockResolvedValue({
			pinHash: hashPin('000000'),
			attempts: 4,
		})

		await expect(
			handler.execute(new ResetPasswordCommand(dto({ pin: '123456' }))),
		).rejects.toBeInstanceOf(UnauthorizedException)

		expect(cache.del).toHaveBeenCalledWith('password-reset:ada@example.com')
		expect(cache.set).not.toHaveBeenCalled()
	})
})
