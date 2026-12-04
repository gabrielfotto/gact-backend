import { beforeEach, describe, expect, it, vi } from 'vitest'
import { hashPin } from '../../../password-reset.cache.js'
import {
	ConfirmDisableEmailTwoFactorCommand,
	ConfirmDisableEmailTwoFactorHandler,
	DisableEmailTwoFactorCommand,
	DisableEmailTwoFactorHandler,
} from '../email-two-factor-settings.command.js'
import {
	ConfirmEmailTwoFactorDto,
	ConfirmPasswordDto,
} from '../../../dtos/email-two-factor.dto.js'

describe('DisableEmailTwoFactorHandler', () => {
	const users = {
		findByIdWithPasswordHash: vi.fn(),
		setEmailTwoFactorEnabled: vi.fn(),
	}
	const passwordHasher = { verify: vi.fn() }
	const cache = { get: vi.fn(), set: vi.fn(), del: vi.fn() }
	const email = { send: vi.fn() }
	const config = {
		get: vi.fn((key: string) => {
			if (key === 'EMAIL_2FA_PIN_LENGTH') return 6
			if (key === 'EMAIL_2FA_PIN_TTL_MS') return 600_000
			if (key === 'EMAIL_2FA_MAX_ATTEMPTS') return 5
			return undefined
		}),
	}

	let disableHandler: DisableEmailTwoFactorHandler
	let confirmHandler: ConfirmDisableEmailTwoFactorHandler

	beforeEach(() => {
		vi.clearAllMocks()
		disableHandler = new DisableEmailTwoFactorHandler(
			users as never,
			passwordHasher as never,
			cache as never,
			email as never,
			config as never,
		)
		confirmHandler = new ConfirmDisableEmailTwoFactorHandler(
			users as never,
			cache as never,
			config as never,
		)
	})

	it('envia pin de desativação quando o 2FA está ativo', async () => {
		users.findByIdWithPasswordHash.mockResolvedValue({
			id: 'user-1',
			email: 'ada@example.com',
			passwordHash: 'hash',
			emailTwoFactorEnabled: true,
		})
		passwordHasher.verify.mockResolvedValue(true)

		await disableHandler.execute(
			new DisableEmailTwoFactorCommand(
				'user-1',
				Object.assign(new ConfirmPasswordDto(), { password: 'Secret1!' }),
			),
		)

		expect(cache.set).toHaveBeenCalledWith(
			'email-2fa:disable:user-1',
			expect.objectContaining({ attempts: 0 }),
			600_000,
		)
	})

	it('desliga a flag quando o pin confere', async () => {
		cache.get.mockResolvedValue({
			pinHash: hashPin('654321'),
			attempts: 0,
			expiresAt: Date.now() + 60_000,
		})

		await confirmHandler.execute(
			new ConfirmDisableEmailTwoFactorCommand(
				'user-1',
				Object.assign(new ConfirmEmailTwoFactorDto(), { pin: '654321' }),
			),
		)

		expect(users.setEmailTwoFactorEnabled).toHaveBeenCalledWith(
			'user-1',
			false,
		)
	})
})
