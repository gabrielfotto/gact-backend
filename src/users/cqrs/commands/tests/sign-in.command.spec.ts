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

	let handler: SignInHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new SignInHandler(
			users as never,
			passwordHasher as never,
			tokens as never,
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
})
