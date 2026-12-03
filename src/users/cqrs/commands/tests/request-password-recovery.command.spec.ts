import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
	RequestPasswordRecoveryCommand,
	RequestPasswordRecoveryHandler,
} from '../request-password-recovery.command.js'
import { RequestPasswordRecoveryDto } from '../../../dtos/request-password-recovery.dto.js'

describe('RequestPasswordRecoveryHandler', () => {
	const users = {
		findByEmail: vi.fn(),
	}
	const cache = {
		set: vi.fn(),
	}
	const email = {
		send: vi.fn(),
	}
	const config = {
		get: vi.fn((key: string) => {
			if (key === 'PASSWORD_RESET_PIN_LENGTH') return 6
			if (key === 'PASSWORD_RESET_PIN_TTL_MS') return 600_000
			return undefined
		}),
	}

	let handler: RequestPasswordRecoveryHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new RequestPasswordRecoveryHandler(
			users as never,
			cache as never,
			email as never,
			config as never,
		)
	})

	it('does not email or cache when the user does not exist', async () => {
		users.findByEmail.mockResolvedValue(null)
		const dto = Object.assign(new RequestPasswordRecoveryDto(), {
			email: 'missing@example.com',
		})

		await expect(
			handler.execute(new RequestPasswordRecoveryCommand(dto)),
		).resolves.toEqual({
			message:
				'Se existir uma conta com este e-mail, um código de recuperação foi enviado.',
		})
		expect(cache.set).not.toHaveBeenCalled()
		expect(email.send).not.toHaveBeenCalled()
	})

	it('stores a pin hash and emails the pin when the user exists', async () => {
		users.findByEmail.mockResolvedValue({
			id: 'user-1',
			email: 'ada@example.com',
		})
		const dto = Object.assign(new RequestPasswordRecoveryDto(), {
			email: 'ada@example.com',
		})

		await expect(
			handler.execute(new RequestPasswordRecoveryCommand(dto)),
		).resolves.toEqual({
			message:
				'Se existir uma conta com este e-mail, um código de recuperação foi enviado.',
		})

		expect(cache.set).toHaveBeenCalledWith(
			'password-reset:ada@example.com',
			expect.objectContaining({
				pinHash: expect.any(String),
				attempts: 0,
			}),
			600_000,
		)
		expect(email.send).toHaveBeenCalledWith(
			expect.objectContaining({
				to: 'ada@example.com',
				subject: 'Código de recuperação de senha',
				text: expect.stringMatching(/\d{6}/),
			}),
		)
		const emailedPin = String(email.send.mock.calls[0][0].text).match(
			/\d{6}/,
		)?.[0]
		expect(emailedPin).toBeDefined()
		expect(cache.set.mock.calls[0][1].pinHash).not.toContain(emailedPin)
	})
})
