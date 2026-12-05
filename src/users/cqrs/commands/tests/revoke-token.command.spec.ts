import { beforeEach, describe, expect, it, vi } from 'vitest'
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

		await expect(
			handler.execute(new RevokeTokenCommand('refresh-token')),
		).resolves.toBeUndefined()
		expect(tokens.revoke).toHaveBeenCalledWith('refresh-token')
	})

	it('não chama revoke quando o cookie está ausente', async () => {
		await expect(
			handler.execute(new RevokeTokenCommand(undefined)),
		).resolves.toBeUndefined()
		expect(tokens.revoke).not.toHaveBeenCalled()
	})

	it('permanece silencioso quando o token é desconhecido', async () => {
		tokens.revoke.mockResolvedValue(false)

		await expect(
			handler.execute(new RevokeTokenCommand('unknown')),
		).resolves.toBeUndefined()
	})
})
