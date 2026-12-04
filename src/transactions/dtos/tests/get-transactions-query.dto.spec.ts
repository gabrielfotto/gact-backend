import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import { GetTransactionsQueryDto } from '../get-transactions-query.dto.js'

describe('GetTransactionsQueryDto', () => {
	it('usa limit padrão 20', async () => {
		const dto = plainToInstance(GetTransactionsQueryDto, {})
		expect(dto.limit).toBe(20)
		expect(await validate(dto)).toHaveLength(0)
	})

	it('aceita cursor e limit válidos', async () => {
		const dto = plainToInstance(GetTransactionsQueryDto, {
			limit: '10',
			cursor: '019a0000-0000-7000-8000-000000000001',
		})
		expect(dto.limit).toBe(10)
		expect(await validate(dto)).toHaveLength(0)
	})

	it('rejeita limit acima de 100', async () => {
		const dto = plainToInstance(GetTransactionsQueryDto, { limit: '101' })
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'limit')).toBe(true)
	})

	it('rejeita cursor inválido', async () => {
		const dto = plainToInstance(GetTransactionsQueryDto, {
			cursor: 'not-a-uuid',
		})
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'cursor')).toBe(true)
	})
})
