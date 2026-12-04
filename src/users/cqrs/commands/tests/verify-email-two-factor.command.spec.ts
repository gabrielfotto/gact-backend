import { UnauthorizedException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VerifyEmailTwoFactorDto } from '../../../dtos/email-two-factor.dto.js'
import { hashPin } from '../../../password-reset.cache.js'
import {
	VerifyEmailTwoFactorCommand,
	VerifyEmailTwoFactorHandler,
} from '../verify-email-two-factor.command.js'

describe('VerifyEmailTwoFactorHandler', () => {
	const cache = {
		get: vi.fn(),
		set: vi.fn(),
		del: vi.fn(),
	}
	const tokens = {
		issue: vi.fn(),
	}
	const config = {
		get: vi.fn((key: string) => {
			if (key === 'EMAIL_2FA_MAX_ATTEMPTS') return 5
			return undefined
		}),
	}

	let handler: VerifyEmailTwoFactorHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new VerifyEmailTwoFactorHandler(
			cache as never,
			tokens as never,
			config as never,
		)
	})

	function dto(pin = '123456') {
		return Object.assign(new VerifyEmailTwoFactorDto(), {
			challengeId: 'challenge-id-with-enough-length',
			pin,
		})
	}

	it('emite tokens quando o pin confere', async () => {
		cache.get.mockResolvedValue({
			userId: 'user-1',
			pinHash: hashPin('123456'),
			attempts: 0,
			expiresAt: Date.now() + 60_000,
		})
		tokens.issue.mockResolvedValue({
			accessToken: 'access',
			refreshToken: 'refresh',
			expiresIn: 900,
		})

		await expect(
			handler.execute(new VerifyEmailTwoFactorCommand(dto())),
		).resolves.toEqual({
			accessToken: 'access',
			refreshToken: 'refresh',
			expiresIn: 900,
		})
		expect(cache.del).toHaveBeenCalled()
		expect(tokens.issue).toHaveBeenCalledWith('user-1', {
			method: 'password',
			claims: { amr: ['pwd', 'email'] },
		})
	})

	it('rejeita pin incorreto e preserva o prazo restante', async () => {
		const expiresAt = Date.now() + 30_000
		cache.get.mockResolvedValue({
			userId: 'user-1',
			pinHash: hashPin('123456'),
			attempts: 0,
			expiresAt,
		})

		await expect(
			handler.execute(new VerifyEmailTwoFactorCommand(dto('000000'))),
		).rejects.toBeInstanceOf(UnauthorizedException)
		expect(tokens.issue).not.toHaveBeenCalled()
		expect(cache.set).toHaveBeenCalledWith(
			'email-2fa:challenge:challenge-id-with-enough-length',
			expect.objectContaining({ attempts: 1, expiresAt }),
			expect.any(Number),
		)
	})

	it('rejeita desafio expirado', async () => {
		cache.get.mockResolvedValue({
			userId: 'user-1',
			pinHash: hashPin('123456'),
			attempts: 0,
			expiresAt: Date.now() - 1,
		})

		await expect(
			handler.execute(new VerifyEmailTwoFactorCommand(dto())),
		).rejects.toBeInstanceOf(UnauthorizedException)
		expect(cache.del).toHaveBeenCalled()
		expect(tokens.issue).not.toHaveBeenCalled()
	})
})
