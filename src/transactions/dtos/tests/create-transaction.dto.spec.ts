import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import {
	CreateTransactionDto,
	CreateTransactionOperation,
} from '../create-transaction.dto.js'

describe('CreateTransactionDto', () => {
	it('accepts a valid deposit payload', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.Deposit,
			value: '10.50',
		})
		expect(await validate(dto)).toHaveLength(0)
	})

	it('requires destinationAddressId for transfer', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.Transfer,
			value: '10.00',
		})
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'destinationAddressId')).toBe(
			true,
		)
	})

	it('requires originalTransactionId for reverse_deposit and omits value', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.ReverseDeposit,
		})
		const errors = await validate(dto)
		expect(
			errors.some(error => error.property === 'originalTransactionId'),
		).toBe(true)
		expect(errors.some(error => error.property === 'value')).toBe(false)
	})

	it('accepts reverse_deposit without value', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: '019a0000-0000-7000-8000-000000000001',
		})
		expect(await validate(dto)).toHaveLength(0)
	})

	it('rejects zero value', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.Deposit,
			value: '0.00',
		})
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'value')).toBe(true)
	})

	it('rejects transfer_received as a client operation', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: 'transfer_received',
			value: '10.00',
		})
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'operation')).toBe(true)
	})
})
