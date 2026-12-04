import { UnauthorizedException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SignInDto } from '../../../dtos/sign-in.dto.js'
import { SignInCommand, SignInHandler } from '../sign-in.command.js'

describe('SignInHandler', () => {
	const users = {
		findByEmailWithPasswordHash: vi.fn(),
		updatePasswordHashById: vi.fn(),
	}
	const passwordHasher = {
		verify: vi.fn(),
		needsRehash: vi.fn(),
		hash: vi.fn(),
	}
	const tokens = {
		issue: vi.fn(),
	}
	const cache = {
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
			return undefined
		}),
	}

	let handler: SignInHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new SignInHandler(
			users as never,
			passwordHasher as never,
			tokens as never,
			cache as never,
			email as never,
			config as never,
		)
	})

	function dto() {
		return Object.assign(new SignInDto(), {
			email: 'ada@example.com',
			password: 'SecurePass1!',
		})
	}

	it('emite access token para credenciais válidas', async () => {
		users.findByEmailWithPasswordHash.mockResolvedValue({
			id: 'user-1',
			email: 'ada@example.com',
			passwordHash: 'stored-hash',
		})
		passwordHasher.verify.mockResolvedValue(true)
		passwordHasher.needsRehash.mockReturnValue(false)
		tokens.issue.mockResolvedValue({
			accessToken: 'jwt-token',
			refreshToken: 'refresh-token',
			expiresIn: 900,
		})

		await expect(handler.execute(new SignInCommand(dto()))).resolves.toEqual({
			accessToken: 'jwt-token',
			refreshToken: 'refresh-token',
			expiresIn: 900,
		})
		expect(passwordHasher.verify).toHaveBeenCalledWith(
			'SecurePass1!',
			'stored-hash',
		)
		expect(tokens.issue).toHaveBeenCalledWith('user-1', { method: 'password' })
	})

	it('verifica senha mesmo sem usuário e rejeita', async () => {
		users.findByEmailWithPasswordHash.mockResolvedValue(null)
		passwordHasher.verify.mockResolvedValue(false)

		await expect(
			handler.execute(new SignInCommand(dto())),
		).rejects.toBeInstanceOf(UnauthorizedException)
		expect(passwordHasher.verify).toHaveBeenCalledWith(
			'SecurePass1!',
			undefined,
		)
		expect(tokens.issue).not.toHaveBeenCalled()
	})

	it('rejeita senha inválida após verify', async () => {
		users.findByEmailWithPasswordHash.mockResolvedValue({
			id: 'user-1',
			email: 'ada@example.com',
			passwordHash: 'stored-hash',
		})
		passwordHasher.verify.mockResolvedValue(false)

		await expect(
			handler.execute(new SignInCommand(dto())),
		).rejects.toBeInstanceOf(UnauthorizedException)
		expect(passwordHasher.verify).toHaveBeenCalled()
		expect(tokens.issue).not.toHaveBeenCalled()
	})

	it('refaz o hash quando necessário', async () => {
		users.findByEmailWithPasswordHash.mockResolvedValue({
			id: 'user-1',
			email: 'ada@example.com',
			passwordHash: 'old-hash',
		})
		passwordHasher.verify.mockResolvedValue(true)
		passwordHasher.needsRehash.mockReturnValue(true)
		passwordHasher.hash.mockResolvedValue('new-hash')
		tokens.issue.mockResolvedValue({
			accessToken: 'jwt-token',
			refreshToken: 'refresh-token',
			expiresIn: 900,
		})

		await handler.execute(new SignInCommand(dto()))

		expect(users.updatePasswordHashById).toHaveBeenCalledWith(
			'user-1',
			'new-hash',
		)
	})

	it('envia desafio por e-mail quando o 2FA está ativo e não emite token', async () => {
		users.findByEmailWithPasswordHash.mockResolvedValue({
			id: 'user-1',
			email: 'ada@example.com',
			passwordHash: 'stored-hash',
			emailTwoFactorEnabled: true,
		})
		passwordHasher.verify.mockResolvedValue(true)
		passwordHasher.needsRehash.mockReturnValue(false)

		const result = await handler.execute(new SignInCommand(dto()))

		expect(result).toEqual(
			expect.objectContaining({
				twoFactorRequired: true,
				expiresIn: 600,
			}),
		)
		expect(tokens.issue).not.toHaveBeenCalled()
		expect(cache.set).toHaveBeenCalledWith(
			expect.stringMatching(/^email-2fa:challenge:/),
			expect.objectContaining({ userId: 'user-1', attempts: 0 }),
			600_000,
		)
		expect(email.send).toHaveBeenCalledWith(
			expect.objectContaining({ to: 'ada@example.com' }),
		)
	})
})
