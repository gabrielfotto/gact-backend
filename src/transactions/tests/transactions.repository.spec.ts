import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Transaction } from '../transactions.entity.js'
import { TransactionRepository } from '../transactions.repository.js'

describe('TransactionRepository', () => {
	const transactions = {
		exists: vi.fn(),
		findOne: vi.fn(),
		create: vi.fn(),
		save: vi.fn(),
	}

	const manager = {
		getRepository: vi.fn(() => transactions),
		query: vi.fn(),
	}

	let repository: TransactionRepository

	beforeEach(() => {
		vi.clearAllMocks()
		repository = new TransactionRepository({} as never)
	})

	it('existsReversal checks originalTransactionId', async () => {
		transactions.exists.mockResolvedValue(true)

		await expect(
			repository.existsReversal(manager as never, 'deposit-1'),
		).resolves.toBe(true)
		expect(transactions.exists).toHaveBeenCalledWith({
			where: { originalTransactionId: 'deposit-1' },
		})
	})

	it('nextUuid reads uuidv7 from postgres', async () => {
		manager.query.mockResolvedValue([{ id: 'uuid-1' }])

		await expect(repository.nextUuid(manager as never)).resolves.toBe(
			'uuid-1',
		)
		expect(manager.query).toHaveBeenCalledWith('SELECT uuidv7() AS id')
	})

	it('insert creates and saves the transaction', async () => {
		const payload = { walletId: 'wallet-1' } as Partial<Transaction>
		transactions.create.mockReturnValue(payload)
		transactions.save.mockResolvedValue({ id: 'tx-1', ...payload })

		await expect(
			repository.insert(manager as never, payload),
		).resolves.toMatchObject({ id: 'tx-1', walletId: 'wallet-1' })
		expect(transactions.create).toHaveBeenCalledWith(payload)
		expect(transactions.save).toHaveBeenCalledWith(payload)
	})
})
