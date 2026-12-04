import { ConflictException, UnauthorizedException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
	ConfirmEmailTwoFactorDto,
	ConfirmPasswordDto,
} from '../../../dtos/email-two-factor.dto.js'
import { hashPin } from '../../../password-reset.cache.js'
import {
	ConfirmEnableEmailTwoFactorCommand,
	ConfirmEnableEmailTwoFactorHandler,
	EnableEmailTwoFactorCommand,
	EnableEmailTwoFactorHandler,
} from '../email-two-factor-settings.command.js'

describe('EnableEmailTwoFactorHandler', () => {
	const users = {
		findByIdWithPasswordHash: vi.fn(),
		setEmailTwoFactorEnabled: vi.fn(),
	}
	const passwordHasher = {
		verify: vi.fn(),
	}
	const cache = {
		get: vi.fn(),
		set: vi.fn(),
		del: vi.fn(),
	}
	const email = {
		send: vi.fn(),
	}
	const config = {
		get: vi.fn((key: string) => {
			if (key === 'EMAIL_2FA_PIN_LENGTH') return 6
			if (key === 'EMAIL_2FA_PIN_TTL_MS') return 600_000
			if (key === 'EMAIL_2FA_MAX_ATTEMPTS') return 5
			return undefined
		}),
	}

	let enableHandler: EnableEmailTwoFactorHandler
	let confirmHandler: ConfirmEnableEmailTwoFactorHandler

	beforeEach(() => {
		vi.clearAllMocks()
		enableHandler = new EnableEmailTwoFactorHandler(
			users as never,
			passwordHasher as never,
			cache as never,
			email as never,
			config as never,
		)
		confirmHandler = new ConfirmEnableEmailTwoFactorHandler(
			users as never,
			cache as never,
			config as never,
		)
	})

	it('envia pin quando a senha confere e o 2FA está desligado', async () => {
		users.findByIdWithPasswordHash.mockResolvedValue({
			id: 'user-1',
			email: 'ada@example.com',
			passwordHash: 'hash',
			emailTwoFactorEnabled: false,
		})
		passwordHasher.verify.mockResolvedValue(true)

		await expect(
			enableHandler.execute(
				new EnableEmailTwoFactorCommand(
					'user-1',
					Object.assign(new ConfirmPasswordDto(), { password: 'Secret1!' }),
				),
			),
		).resolves.toEqual({
			message: 'Código enviado para o e-mail da conta.',
		})
		expect(cache.set).toHaveBeenCalledWith(
			'email-2fa:enable:user-1',
			expect.objectContaining({ attempts: 0 }),
			600_000,
		)
		expect(email.send).toHaveBeenCalled()
	})

	it('rejeita senha inválida', async () => {
		users.findByIdWithPasswordHash.mockResolvedValue({
			id: 'user-1',
			passwordHash: 'hash',
			emailTwoFactorEnabled: false,
		})
		passwordHasher.verify.mockResolvedValue(false)

		await expect(
			enableHandler.execute(
				new EnableEmailTwoFactorCommand(
					'user-1',
					Object.assign(new ConfirmPasswordDto(), { password: 'wrong' }),
				),
			),
		).rejects.toBeInstanceOf(UnauthorizedException)
		expect(email.send).not.toHaveBeenCalled()
	})

	it('conflita quando o 2FA já está ativo', async () => {
		users.findByIdWithPasswordHash.mockResolvedValue({
			id: 'user-1',
			passwordHash: 'hash',
			emailTwoFactorEnabled: true,
		})
		passwordHasher.verify.mockResolvedValue(true)

		await expect(
			enableHandler.execute(
				new EnableEmailTwoFactorCommand(
					'user-1',
					Object.assign(new ConfirmPasswordDto(), { password: 'Secret1!' }),
				),
			),
		).rejects.toBeInstanceOf(ConflictException)
	})

	it('liga a flag quando o pin de ativação confere', async () => {
		cache.get.mockResolvedValue({
			pinHash: hashPin('123456'),
			attempts: 0,
			expiresAt: Date.now() + 60_000,
		})

		await confirmHandler.execute(
			new ConfirmEnableEmailTwoFactorCommand(
				'user-1',
				Object.assign(new ConfirmEmailTwoFactorDto(), { pin: '123456' }),
			),
		)

		expect(users.setEmailTwoFactorEnabled).toHaveBeenCalledWith('user-1', true)
	})
})
