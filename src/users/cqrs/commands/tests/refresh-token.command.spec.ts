import { UnauthorizedException } from '@nestjs/common'
import { RefreshTokenError } from '@nestjs/authentication'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RefreshTokenDto } from '../../../dtos/refresh-token.dto.js'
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
		const dto = Object.assign(new RefreshTokenDto(), {
			refreshToken: 'old-refresh',
		})

		await expect(
			handler.execute(new RefreshTokenCommand(dto)),
		).resolves.toEqual(pair)
		expect(tokens.refresh).toHaveBeenCalledWith('old-refresh')
	})

	it('mapeia RefreshTokenError para UnauthorizedException', async () => {
		tokens.refresh.mockRejectedValue(new RefreshTokenError('invalid'))
		const dto = Object.assign(new RefreshTokenDto(), {
			refreshToken: 'bad-token',
		})

		await expect(
			handler.execute(new RefreshTokenCommand(dto)),
		).rejects.toBeInstanceOf(UnauthorizedException)
	})
})
