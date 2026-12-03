import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RevokeTokenDto } from '../../../dtos/revoke-token.dto.js'
import {
	RevokeTokenCommand,
	RevokeTokenHandler,
} from '../revoke-token.command.js'

describe('RevokeTokenHandler', () => {
	const tokens = {
		revoke: vi.fn(),
	}

	let handler: RevokeTokenHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new RevokeTokenHandler(tokens as never)
	})

	it('revokes the refresh token', async () => {
		tokens.revoke.mockResolvedValue(true)
		const dto = Object.assign(new RevokeTokenDto(), {
			refreshToken: 'refresh-token',
		})

		await expect(
			handler.execute(new RevokeTokenCommand(dto)),
		).resolves.toBeUndefined()
		expect(tokens.revoke).toHaveBeenCalledWith('refresh-token')
	})

	it('stays silent when the token is unknown', async () => {
		tokens.revoke.mockResolvedValue(false)
		const dto = Object.assign(new RevokeTokenDto(), {
			refreshToken: 'unknown',
		})

		await expect(
			handler.execute(new RevokeTokenCommand(dto)),
		).resolves.toBeUndefined()
	})
})
