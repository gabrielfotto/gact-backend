import {
	Between,
	LessThan,
	LessThanOrEqual,
	MoreThanOrEqual,
} from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Transaction, TransactionOperation } from '../transactions.entity.js'
import { TransactionRepository } from '../transactions.repository.js'

describe('TransactionRepository', () => {
	const transactions = {
		exists: vi.fn(),
		findOne: vi.fn(),
		find: vi.fn(),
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
		repository = new TransactionRepository(transactions as never)
	})

	it('findById carrega a transação pelo id', async () => {
		transactions.findOne.mockResolvedValue({ id: 'tx-1' })

		await expect(
			repository.findById(manager as never, 'tx-1'),
		).resolves.toMatchObject({ id: 'tx-1' })
		expect(transactions.findOne).toHaveBeenCalledWith({
			where: { id: 'tx-1' },
		})
	})

	it('findTransferReceived filtra por id relacionado e operação', async () => {
		transactions.findOne.mockResolvedValue({ id: 'recv-1' })

		await expect(
			repository.findTransferReceived(manager as never, 'pair-1'),
		).resolves.toMatchObject({ id: 'recv-1' })
		expect(transactions.findOne).toHaveBeenCalledWith({
			where: {
				relatedTransactionId: 'pair-1',
				operation: TransactionOperation.TransferReceived,
			},
		})
	})

	it('findTransferSent filtra por id relacionado e operação', async () => {
		transactions.findOne.mockResolvedValue({ id: 'sent-1' })

		await expect(
			repository.findTransferSent(manager as never, 'pair-1'),
		).resolves.toMatchObject({ id: 'sent-1' })
		expect(transactions.findOne).toHaveBeenCalledWith({
			where: {
				relatedTransactionId: 'pair-1',
				operation: TransactionOperation.TransferSent,
			},
		})
	})

	it('existsReversal verifica originalTransactionId', async () => {
		transactions.exists.mockResolvedValue(true)

		await expect(
			repository.existsReversal(manager as never, 'deposit-1'),
		).resolves.toBe(true)
		expect(transactions.exists).toHaveBeenCalledWith({
			where: { originalTransactionId: 'deposit-1' },
		})
	})

	it('nextUuid lê uuidv7 do postgres', async () => {
		manager.query.mockResolvedValue([{ id: 'uuid-1' }])

		await expect(repository.nextUuid(manager as never)).resolves.toBe('uuid-1')
		expect(manager.query).toHaveBeenCalledWith('SELECT uuidv7() AS id')
	})

	it('insert cria e salva a transação', async () => {
		const payload = { walletId: 'wallet-1' } as Partial<Transaction>
		transactions.create.mockReturnValue(payload)
		transactions.save.mockResolvedValue({ id: 'tx-1', ...payload })

		await expect(
			repository.insert(manager as never, payload),
		).resolves.toMatchObject({ id: 'tx-1', walletId: 'wallet-1' })
		expect(transactions.create).toHaveBeenCalledWith(payload)
		expect(transactions.save).toHaveBeenCalledWith(payload)
	})

	it('listByWalletId pagina com cursor LessThan e take limit + 1', async () => {
		transactions.find.mockResolvedValue([])

		await repository.listByWalletId('wallet-1', {
			cursor: 'tx-9',
			limit: 20,
		})

		expect(transactions.find).toHaveBeenCalledWith({
			where: {
				walletId: 'wallet-1',
				id: LessThan('tx-9'),
			},
			order: { id: 'DESC' },
			take: 21,
		})
	})

	it('listByWalletId omite o cursor quando não informado', async () => {
		transactions.find.mockResolvedValue([])

		await repository.listByWalletId('wallet-1', { limit: 5 })

		expect(transactions.find).toHaveBeenCalledWith({
			where: { walletId: 'wallet-1' },
			order: { id: 'DESC' },
			take: 6,
		})
	})

	it('listByWalletId filtra createdAt com Between quando from e to', async () => {
		transactions.find.mockResolvedValue([])
		const from = new Date('2026-01-01T00:00:00.000Z')
		const to = new Date('2026-01-31T23:59:59.999Z')

		await repository.listByWalletId('wallet-1', { limit: 20, from, to })

		expect(transactions.find).toHaveBeenCalledWith({
			where: {
				walletId: 'wallet-1',
				createdAt: Between(from, to),
			},
			order: { id: 'DESC' },
			take: 21,
		})
	})

	it('listByWalletId filtra createdAt com bound único', async () => {
		transactions.find.mockResolvedValue([])
		const from = new Date('2026-01-01T00:00:00.000Z')
		const to = new Date('2026-01-31T23:59:59.999Z')

		await repository.listByWalletId('wallet-1', { limit: 10, from })
		expect(transactions.find).toHaveBeenCalledWith({
			where: {
				walletId: 'wallet-1',
				createdAt: MoreThanOrEqual(from),
			},
			order: { id: 'DESC' },
			take: 11,
		})

		await repository.listByWalletId('wallet-1', { limit: 10, to })
		expect(transactions.find).toHaveBeenCalledWith({
			where: {
				walletId: 'wallet-1',
				createdAt: LessThanOrEqual(to),
			},
			order: { id: 'DESC' },
			take: 11,
		})
	})
})
