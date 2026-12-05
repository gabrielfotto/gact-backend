import { UnauthorizedException } from '@nestjs/common'
import { RefreshTokenError } from '@nestjs/authentication'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
	RefreshTokenCommand,
	RefreshTokenHandler,
} from '../refresh-token.command.js'

describe('RefreshTokenHandler', () => {
	const tokens = {
		refresh: vi.fn(),
	}

	let handler: RefreshTokenHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new RefreshTokenHandler(tokens as never)
	})

	it('retorna um novo par de tokens', async () => {
		const pair = {
			accessToken: 'new-access',
			refreshToken: 'new-refresh',
			expiresIn: 900,
		}
		tokens.refresh.mockResolvedValue(pair)

		await expect(
			handler.execute(new RefreshTokenCommand('old-refresh')),
		).resolves.toEqual(pair)
		expect(tokens.refresh).toHaveBeenCalledWith('old-refresh')
	})

	it('mapeia RefreshTokenError para UnauthorizedException', async () => {
		tokens.refresh.mockRejectedValue(new RefreshTokenError('invalid'))

		await expect(
			handler.execute(new RefreshTokenCommand('bad-token')),
		).rejects.toBeInstanceOf(UnauthorizedException)
	})
})
