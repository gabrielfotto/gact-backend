import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { ResetPasswordDto } from '../reset-password.dto.js'

describe('ResetPasswordDto', () => {
	const valid = {
		email: ' Ada@Example.com ',
		pin: '123456',
		password: 'SecurePass1!',
	}

	async function validateDto(payload: Record<string, unknown>) {
		const dto = plainToInstance(ResetPasswordDto, payload)
		return { dto, errors: await validate(dto) }
	}

	it('accepts a valid payload and normalizes email', async () => {
		const { dto, errors } = await validateDto(valid)
		expect(errors).toHaveLength(0)
		expect(dto.email).toBe('ada@example.com')
	})

	it('rejects a short pin', async () => {
		const { errors } = await validateDto({ ...valid, pin: '123' })
		expect(errors.some((error) => error.property === 'pin')).toBe(true)
	})

	it('rejects a non-digit pin', async () => {
		const { errors } = await validateDto({ ...valid, pin: '12ab56' })
		expect(errors.some((error) => error.property === 'pin')).toBe(true)
	})

	it('rejects a weak password', async () => {
		const { errors } = await validateDto({ ...valid, password: 'short' })
		expect(errors.some((error) => error.property === 'password')).toBe(true)
	})
})
