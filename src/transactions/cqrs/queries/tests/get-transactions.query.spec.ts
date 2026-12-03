import { NotFoundException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetTransactionsQueryDto } from '../../../dtos/get-transactions-query.dto.js'
import {
	Transaction,
	TransactionOperation,
	TransactionStatus,
} from '../../../transactions.entity.js'
import {
	GetTransactionsHandler,
	GetTransactionsQuery,
} from '../get-transactions.query.js'

describe('GetTransactionsHandler', () => {
	const wallets = {
		findIdByUserId: vi.fn(),
	}

	const transactions = {
		listByWalletId: vi.fn(),
	}

	let handler: GetTransactionsHandler

	beforeEach(() => {
		vi.clearAllMocks()
		wallets.findIdByUserId.mockResolvedValue({ id: 'wallet-1' })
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
		transactions.listByWalletId.mockResolvedValue(rows)

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 20 })
		const result = await handler.execute(
			new GetTransactionsQuery('user-1', params),
		)

		expect(wallets.findIdByUserId).toHaveBeenCalledWith('user-1')
		expect(transactions.listByWalletId).toHaveBeenCalledWith('wallet-1', {
			cursor: undefined,
			limit: 20,
		})
		expect(result.items).toHaveLength(2)
		expect(result.nextCursor).toBeNull()
		expect(result.items[0]).toMatchObject({
			id: 'tx-3',
			walletId: 'wallet-1',
			value: '10.00',
		})
	})

	it('applies cursor and returns nextCursor when there is another page', async () => {
		const rows = [
			makeTransaction('tx-3'),
			makeTransaction('tx-2'),
			makeTransaction('tx-1'),
		]
		transactions.listByWalletId.mockResolvedValue(rows)

		const params = Object.assign(new GetTransactionsQueryDto(), {
			limit: 2,
			cursor: 'tx-4',
		})
		const result = await handler.execute(
			new GetTransactionsQuery('user-1', params),
		)

		expect(transactions.listByWalletId).toHaveBeenCalledWith('wallet-1', {
			cursor: 'tx-4',
			limit: 2,
		})
		expect(result.items).toHaveLength(2)
		expect(result.items.map(item => item.id)).toEqual(['tx-3', 'tx-2'])
		expect(result.nextCursor).toBe('tx-2')
	})

	it('returns nextCursor null when there are no more items', async () => {
		transactions.listByWalletId.mockResolvedValue([makeTransaction('tx-1')])

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 2 })
		const result = await handler.execute(
			new GetTransactionsQuery('user-1', params),
		)

		expect(result.items).toHaveLength(1)
		expect(result.nextCursor).toBeNull()
	})

	it('throws NotFoundException when the wallet does not exist', async () => {
		wallets.findIdByUserId.mockResolvedValue(null)

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 20 })
		await expect(
			handler.execute(new GetTransactionsQuery('missing-user', params)),
		).rejects.toBeInstanceOf(NotFoundException)
		expect(transactions.listByWalletId).not.toHaveBeenCalled()
	})

	it('passes limit to the repository', async () => {
		transactions.listByWalletId.mockResolvedValue([])

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 5 })
		await handler.execute(new GetTransactionsQuery('user-1', params))

		expect(transactions.listByWalletId).toHaveBeenCalledWith('wallet-1', {
			cursor: undefined,
			limit: 5,
		})
	})
})
