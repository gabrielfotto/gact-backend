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

	it('revoga o refresh token', async () => {
		tokens.revoke.mockResolvedValue(true)
		const dto = Object.assign(new RevokeTokenDto(), {
			refreshToken: 'refresh-token',
		})

		await expect(
			handler.execute(new RevokeTokenCommand(dto)),
		).resolves.toBeUndefined()
		expect(tokens.revoke).toHaveBeenCalledWith('refresh-token')
	})

	it('permanece silencioso quando o token é desconhecido', async () => {
		tokens.revoke.mockResolvedValue(false)
		const dto = Object.assign(new RevokeTokenDto(), {
			refreshToken: 'unknown',
		})

		await expect(
			handler.execute(new RevokeTokenCommand(dto)),
		).resolves.toBeUndefined()
	})
})
