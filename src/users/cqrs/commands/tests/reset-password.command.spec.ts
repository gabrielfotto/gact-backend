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

	it('atualiza a senha e limpa o cache com pin válido', async () => {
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

	it('rejeita pin expirado ou ausente', async () => {
		cache.get.mockResolvedValue(undefined)

		await expect(
			handler.execute(new ResetPasswordCommand(dto())),
		).rejects.toBeInstanceOf(UnauthorizedException)
		expect(users.updatePasswordHashByEmail).not.toHaveBeenCalled()
	})

	it('incrementa tentativas com pin incorreto', async () => {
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

	it('limpa o cache ao atingir o máximo de tentativas', async () => {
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

	it('rejeita quando o pin é válido mas o usuário não existe mais', async () => {
		cache.get.mockResolvedValue({
			pinHash: hashPin('123456'),
			attempts: 0,
		})
		passwordHasher.hash.mockResolvedValue('new-hash')
		users.updatePasswordHashByEmail.mockResolvedValue(0)

		await expect(
			handler.execute(new ResetPasswordCommand(dto())),
		).rejects.toBeInstanceOf(UnauthorizedException)
		expect(cache.del).toHaveBeenCalledWith('password-reset:ada@example.com')
	})
})
