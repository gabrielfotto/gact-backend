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

	it('lista transações da carteira do usuário sem cursor', async () => {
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
			from: undefined,
			to: undefined,
		})
		expect(result.items).toHaveLength(2)
		expect(result.nextCursor).toBeNull()
		expect(result.items[0]).toMatchObject({
			id: 'tx-3',
			walletId: 'wallet-1',
			value: '10.00',
		})
	})

	it('aplica cursor e retorna nextCursor quando há outra página', async () => {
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
			from: undefined,
			to: undefined,
		})
		expect(result.items).toHaveLength(2)
		expect(result.items.map(item => item.id)).toEqual(['tx-3', 'tx-2'])
		expect(result.nextCursor).toBe('tx-2')
	})

	it('converte from/to YYYY-MM-DD para bounds UTC do dia', async () => {
		transactions.listByWalletId.mockResolvedValue([])

		const params = Object.assign(new GetTransactionsQueryDto(), {
			limit: 20,
			from: '2026-01-01',
			to: '2026-01-31',
		})
		await handler.execute(new GetTransactionsQuery('user-1', params))

		expect(transactions.listByWalletId).toHaveBeenCalledWith('wallet-1', {
			cursor: undefined,
			limit: 20,
			from: new Date('2026-01-01T00:00:00.000Z'),
			to: new Date('2026-01-31T23:59:59.999Z'),
		})
	})

	it('retorna nextCursor null quando não há mais itens', async () => {
		transactions.listByWalletId.mockResolvedValue([makeTransaction('tx-1')])

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 2 })
		const result = await handler.execute(
			new GetTransactionsQuery('user-1', params),
		)

		expect(result.items).toHaveLength(1)
		expect(result.nextCursor).toBeNull()
	})

	it('lança NotFoundException quando a carteira não existe', async () => {
		wallets.findIdByUserId.mockResolvedValue(null)

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 20 })
		await expect(
			handler.execute(new GetTransactionsQuery('missing-user', params)),
		).rejects.toBeInstanceOf(NotFoundException)
		expect(transactions.listByWalletId).not.toHaveBeenCalled()
	})

	it('repassa o limit ao repositório', async () => {
		transactions.listByWalletId.mockResolvedValue([])

		const params = Object.assign(new GetTransactionsQueryDto(), { limit: 5 })
		await handler.execute(new GetTransactionsQuery('user-1', params))

		expect(transactions.listByWalletId).toHaveBeenCalledWith('wallet-1', {
			cursor: undefined,
			limit: 5,
			from: undefined,
			to: undefined,
		})
	})
})
