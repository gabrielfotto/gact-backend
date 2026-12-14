import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'
import {
	CreateTransactionDto,
	CreateTransactionOperation,
} from '../create-transaction.dto.js'

describe('CreateTransactionDto', () => {
	it('aceita um payload de depósito válido', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.Deposit,
			value: '10.50',
		})
		expect(await validate(dto)).toHaveLength(0)
	})

	it('exige destinationAddressId para transfer', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.Transfer,
			value: '10.00',
		})
		const errors = await validate(dto)
		expect(
			errors.some(error => error.property === 'destinationAddressId'),
		).toBe(true)
	})

	it('exige originalTransactionId para reverse_deposit e omite value', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.ReverseDeposit,
		})
		const errors = await validate(dto)
		expect(
			errors.some(error => error.property === 'originalTransactionId'),
		).toBe(true)
		expect(errors.some(error => error.property === 'value')).toBe(false)
	})

	it('aceita reverse_deposit sem value', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: '019a0000-0000-7000-8000-000000000001',
		})
		expect(await validate(dto)).toHaveLength(0)
	})

	it('rejeita value zero', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.Deposit,
			value: '0.00',
		})
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'value')).toBe(true)
	})

	it('rejeita value negativo', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.Deposit,
			value: '-10.00',
		})
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'value')).toBe(true)
	})

	it('aceita um payload de transfer válido', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.Transfer,
			value: '10.00',
			destinationAddressId: '7K2M9XQH',
		})
		expect(await validate(dto)).toHaveLength(0)
	})

	it('aceita return_transfer sem value', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: '019a0000-0000-7000-8000-000000000001',
		})
		expect(await validate(dto)).toHaveLength(0)
	})

	it('exige originalTransactionId para return_transfer e omite value', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: CreateTransactionOperation.ReturnTransfer,
		})
		const errors = await validate(dto)
		expect(
			errors.some(error => error.property === 'originalTransactionId'),
		).toBe(true)
		expect(errors.some(error => error.property === 'value')).toBe(false)
	})

	it('rejeita reverse_transfer como operação do cliente', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: 'reverse_transfer',
			originalTransactionId: '019a0000-0000-7000-8000-000000000001',
		})
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'operation')).toBe(true)
	})

	it('rejeita transfer_received como operação do cliente', async () => {
		const dto = plainToInstance(CreateTransactionDto, {
			operation: 'transfer_received',
			value: '10.00',
		})
		const errors = await validate(dto)
		expect(errors.some(error => error.property === 'operation')).toBe(true)
	})
})
