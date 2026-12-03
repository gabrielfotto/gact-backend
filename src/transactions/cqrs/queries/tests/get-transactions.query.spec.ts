import { NotFoundException } from '@nestjs/common'
import { LessThan } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetTransactionsQueryDto } from '../../../dtos/get-transactions-query.dto.js'
import {
	Transaction,
	TransactionOperation,
	TransactionStatus,
} from '../../../transactions.entity.js'
import { Wallet } from '../../../../wallets/wallets.entity.js'
import {
	GetTransactionsHandler,
	GetTransactionsQuery,
} from '../get-transactions.query.js'

describe('GetTransactionsHandler', () => {
	const wallet = Object.assign(new Wallet(), {
		id: 'wallet-1',
		userId: 'user-1',
	})

	const wallets = {
		findOne: vi.fn(),
	}

	const transactions = {
		find: vi.fn(),
	}

	let handler: GetTransactionsHandler

	beforeEach(() => {
		vi.clearAllMocks()
		wallets.findOne.mockResolvedValue(wallet)
		handler = new GetTransactionsHandler(
			wallets as never,
			transactions as never,
		)
	})

	function makeTransaction(id: string): Transaction {
		return Object.assign(new Transaction(), {
			id,
			status: TransactionStatus.Success,
			operation: TransactionOperation.Deposited,
			value: '10.00',
			walletBalanceBefore: '0.00',
			walletBalanceAfter: '10.00',
			walletId: 'wallet-1',
			createdAt: new Date('2026-01-01T00:00:00.000Z'),
			updatedAt: new Date('2026-01-01T00:00:00.000Z'),
		})
	}

	it('lists transactions for the user wallet without cursor', async () => {
		const rows = [makeTransaction('tx-3'), makeTransaction('tx-2')]
		transactions.find.mockResolvedValue(rows)

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 20 })
		const result = await handler.execute(
			new GetTransactionsQuery('user-1', params),
		)

		expect(wallets.findOne).toHaveBeenCalledWith({
			where: { userId: 'user-1' },
			select: { id: true },
		})
		expect(transactions.find).toHaveBeenCalledWith({
			where: { walletId: 'wallet-1' },
			order: { id: 'DESC' },
			take: 21,
		})
		expect(result.items).toHaveLength(2)
		expect(result.nextCursor).toBeNull()
		expect(result.items[0]).toMatchObject({
			id: 'tx-3',
			walletId: 'wallet-1',
			value: '10.00',
		})
	})

	it('applies cursor with LessThan and returns nextCursor when there is another page', async () => {
		const rows = [
			makeTransaction('tx-3'),
			makeTransaction('tx-2'),
			makeTransaction('tx-1'),
		]
		transactions.find.mockResolvedValue(rows)

		const params = Object.assign(new GetTransactionsQueryDto(), {
			limit: 2,
			cursor: 'tx-4',
		})
		const result = await handler.execute(
			new GetTransactionsQuery('user-1', params),
		)

		expect(transactions.find).toHaveBeenCalledWith({
			where: {
				walletId: 'wallet-1',
				id: LessThan('tx-4'),
			},
			order: { id: 'DESC' },
			take: 3,
		})
		expect(result.items).toHaveLength(2)
		expect(result.items.map(item => item.id)).toEqual(['tx-3', 'tx-2'])
		expect(result.nextCursor).toBe('tx-2')
	})

	it('returns nextCursor null when there are no more items', async () => {
		transactions.find.mockResolvedValue([makeTransaction('tx-1')])

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 2 })
		const result = await handler.execute(
			new GetTransactionsQuery('user-1', params),
		)

		expect(result.items).toHaveLength(1)
		expect(result.nextCursor).toBeNull()
	})

	it('throws NotFoundException when the wallet does not exist', async () => {
		wallets.findOne.mockResolvedValue(null)

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 20 })
		await expect(
			handler.execute(new GetTransactionsQuery('missing-user', params)),
		).rejects.toBeInstanceOf(NotFoundException)
		expect(transactions.find).not.toHaveBeenCalled()
	})

	it('respects limit by requesting limit + 1 rows', async () => {
		transactions.find.mockResolvedValue([])

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 5 })
		await handler.execute(new GetTransactionsQuery('user-1', params))

		expect(transactions.find).toHaveBeenCalledWith(
			expect.objectContaining({ take: 6 }),
		)
	})
})
