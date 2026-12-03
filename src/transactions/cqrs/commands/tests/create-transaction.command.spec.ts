import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateTransactionDto } from '../../../dtos/create-transaction.dto.js'
import { CreateTransactionOperation } from '../../../dtos/index.js'
import {
	Transaction,
	TransactionOperation,
	TransactionStatus,
} from '../../../transactions.entity.js'
import { Wallet } from '../../../../wallets/wallets.entity.js'
import {
	CreateTransactionCommand,
	CreateTransactionHandler,
} from '../create-transaction.command.js'

describe('CreateTransactionHandler', () => {
	const senderWallet = {
		id: 'wallet-sender',
		userId: 'user-1',
		balance: '100.00',
		addressId: 'SENDER01',
	} as Wallet

	const destinationWallet = {
		id: 'wallet-dest',
		userId: 'user-2',
		balance: '50.00',
		addressId: '7K2M9XQH',
	} as Wallet

	let walletsById: Map<string, Wallet>
	let walletsByUserId: Map<string, Wallet>
	let walletsByAddress: Map<string, Wallet>
	let transactions: Transaction[]
	let handler: CreateTransactionHandler

	const walletRepo = {
		findOne: vi.fn(),
		update: vi.fn(),
		createQueryBuilder: vi.fn(),
	}

	const transactionRepo = {
		findOne: vi.fn(),
		exists: vi.fn(),
		create: vi.fn(),
		save: vi.fn(),
	}

	const manager = {
		getRepository: vi.fn((entity: unknown) => {
			if (entity === Wallet) return walletRepo
			if (entity === Transaction) return transactionRepo
			throw new Error(`Unexpected repository: ${String(entity)}`)
		}),
		query: vi.fn(),
	}

	const dataSource = {
		transaction: vi.fn(async (fn: (m: typeof manager) => Promise<unknown>) =>
			fn(manager),
		),
	}

	beforeEach(() => {
		vi.clearAllMocks()
		const sender = Object.assign(new Wallet(), senderWallet)
		const destination = Object.assign(new Wallet(), destinationWallet)
		walletsById = new Map([
			[sender.id, sender],
			[destination.id, destination],
		])
		walletsByUserId = new Map([
			[sender.userId, sender],
			[destination.userId, destination],
		])
		walletsByAddress = new Map([
			[sender.addressId, sender],
			[destination.addressId, destination],
		])
		transactions = []

		walletRepo.findOne.mockImplementation(
			async ({
				where,
			}: {
				where: { userId?: string; addressId?: string; id?: string }
			}) => {
				if (where.userId) return walletsByUserId.get(where.userId) ?? null
				if (where.addressId) return walletsByAddress.get(where.addressId) ?? null
				if (where.id) return walletsById.get(where.id) ?? null
				return null
			},
		)

		walletRepo.update.mockImplementation(
			async (
				criteria: { id: string },
				changes: { balance: string },
			) => {
				const wallet = walletsById.get(criteria.id)
				if (wallet) {
					wallet.balance = changes.balance
				}
				return { affected: wallet ? 1 : 0 }
			},
		)

		walletRepo.createQueryBuilder.mockImplementation(() => {
			const state: { userId?: string; id?: string } = {}
			const qb = {
				setLock: vi.fn().mockReturnThis(),
				where: vi.fn((clause: string, params: Record<string, string>) => {
					if (clause.includes('user_id')) state.userId = params.userId
					if (clause.includes('wallet.id') || clause.includes('.id')) {
						state.id = params.id
					}
					return qb
				}),
				getOne: vi.fn(async () => {
					if (state.userId) return walletsByUserId.get(state.userId) ?? null
					if (state.id) return walletsById.get(state.id) ?? null
					return null
				}),
			}
			return qb
		})

		transactionRepo.create.mockImplementation(
			(value: Partial<Transaction>) => value,
		)
		transactionRepo.save.mockImplementation(async (value: Partial<Transaction>) => {
			const saved = {
				id: `tx-${transactions.length + 1}`,
				createdAt: new Date('2026-01-01T00:00:00.000Z'),
				updatedAt: new Date('2026-01-01T00:00:00.000Z'),
				...value,
			} as Transaction
			transactions.push(saved)
			return saved
		})
		transactionRepo.findOne.mockImplementation(
			async ({
				where,
			}: {
				where: Partial<Transaction>
			}) => {
				return (
					transactions.find(tx => {
						return Object.entries(where).every(
							([key, expected]) =>
								tx[key as keyof Transaction] === expected,
						)
					}) ?? null
				)
			},
		)
		transactionRepo.exists.mockImplementation(
			async ({
				where,
			}: {
				where: Partial<Transaction>
			}) => {
				return transactions.some(tx =>
					Object.entries(where).every(
						([key, expected]) => tx[key as keyof Transaction] === expected,
					),
				)
			},
		)

		manager.query.mockResolvedValue([{ id: 'related-1' }])

		handler = new CreateTransactionHandler(dataSource as never)
	})

	it('credits the wallet on deposit and returns balances', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Deposit,
			value: '25.50',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-1', dto),
		)

		expect(result).toMatchObject({
			operation: TransactionOperation.Deposit,
			status: TransactionStatus.Success,
			value: '25.50',
			walletBalanceBefore: '100.00',
			walletBalanceAfter: '125.50',
			walletId: 'wallet-sender',
		})
		expect(walletsById.get('wallet-sender')!.balance).toBe('125.50')
		expect(walletRepo.update).toHaveBeenCalledWith(
			{ id: 'wallet-sender' },
			{ balance: '125.50' },
		)
	})

	it('creates transfer_sent and transfer_received and updates both wallets', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.TransferSent,
			value: '40.00',
			destinationAddressId: '7k2m9xqh',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-1', dto),
		)

		expect(walletRepo.findOne).toHaveBeenCalledWith({
			where: { addressId: '7K2M9XQH' },
		})
		expect(result.operation).toBe(TransactionOperation.TransferSent)
		expect(result.relatedTransactionId).toBe('related-1')
		expect(result.walletBalanceBefore).toBe('100.00')
		expect(result.walletBalanceAfter).toBe('60.00')
		expect(transactions).toHaveLength(2)
		expect(transactions[1]).toMatchObject({
			operation: TransactionOperation.TransferReceived,
			walletId: 'wallet-dest',
			sourceWalletId: 'wallet-sender',
			relatedTransactionId: 'related-1',
			walletBalanceBefore: '50.00',
			walletBalanceAfter: '90.00',
		})
		expect(walletsById.get('wallet-sender')!.balance).toBe('60.00')
		expect(walletsById.get('wallet-dest')!.balance).toBe('90.00')
	})

	it('rejects transfer when balance is insufficient', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.TransferSent,
			value: '150.00',
			destinationAddressId: '7K2M9XQH',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
		expect(transactions).toHaveLength(0)
	})

	it('rejects self-transfer', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.TransferSent,
			value: '10.00',
			destinationAddressId: 'sender01',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
	})

	it('reverses a deposit using the original value', async () => {
		transactions.push({
			id: 'deposit-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.Deposit,
			value: '30.00',
			walletBalanceBefore: '70.00',
			walletBalanceAfter: '100.00',
			walletId: 'wallet-sender',
			createdAt: new Date(),
			updatedAt: new Date(),
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.DepositReversal,
			value: '30.00',
			originalTransactionId: 'deposit-1',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-1', dto),
		)

		expect(result).toMatchObject({
			operation: TransactionOperation.DepositReversal,
			value: '30.00',
			walletBalanceBefore: '100.00',
			walletBalanceAfter: '70.00',
			originalTransactionId: 'deposit-1',
		})
		expect(walletsById.get('wallet-sender')!.balance).toBe('70.00')
	})

	it('rejects a second deposit reversal', async () => {
		transactions.push(
			{
				id: 'deposit-1',
				status: TransactionStatus.Success,
				operation: TransactionOperation.Deposit,
				value: '30.00',
				walletBalanceBefore: '70.00',
				walletBalanceAfter: '100.00',
				walletId: 'wallet-sender',
			} as Transaction,
			{
				id: 'rev-1',
				status: TransactionStatus.Success,
				operation: TransactionOperation.DepositReversal,
				value: '30.00',
				walletBalanceBefore: '100.00',
				walletBalanceAfter: '70.00',
				walletId: 'wallet-sender',
				originalTransactionId: 'deposit-1',
			} as Transaction,
		)
		walletsById.get('wallet-sender')!.balance = '70.00'

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.DepositReversal,
			value: '30.00',
			originalTransactionId: 'deposit-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(ConflictException)
	})

	it('rejects deposit reversal when value does not match original', async () => {
		transactions.push({
			id: 'deposit-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.Deposit,
			value: '30.00',
			walletBalanceBefore: '70.00',
			walletBalanceAfter: '100.00',
			walletId: 'wallet-sender',
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.DepositReversal,
			value: '10.00',
			originalTransactionId: 'deposit-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
	})

	it('reverses a transfer_sent on both wallets', async () => {
		transactions.push(
			{
				id: 'sent-1',
				status: TransactionStatus.Success,
				operation: TransactionOperation.TransferSent,
				value: '20.00',
				walletBalanceBefore: '100.00',
				walletBalanceAfter: '80.00',
				walletId: 'wallet-sender',
				relatedTransactionId: 'pair-1',
			} as Transaction,
			{
				id: 'recv-1',
				status: TransactionStatus.Success,
				operation: TransactionOperation.TransferReceived,
				value: '20.00',
				walletBalanceBefore: '50.00',
				walletBalanceAfter: '70.00',
				walletId: 'wallet-dest',
				sourceWalletId: 'wallet-sender',
				relatedTransactionId: 'pair-1',
			} as Transaction,
		)
		walletsById.get('wallet-sender')!.balance = '80.00'
		walletsById.get('wallet-dest')!.balance = '70.00'
		manager.query.mockResolvedValue([{ id: 'rev-pair' }])

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.TransferReversal,
			value: '20.00',
			originalTransactionId: 'sent-1',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-1', dto),
		)

		expect(result).toMatchObject({
			operation: TransactionOperation.TransferReversal,
			value: '20.00',
			walletBalanceBefore: '80.00',
			walletBalanceAfter: '100.00',
			originalTransactionId: 'sent-1',
			relatedTransactionId: 'rev-pair',
		})
		expect(transactions).toHaveLength(4)
		expect(transactions[3]).toMatchObject({
			operation: TransactionOperation.TransferReversal,
			walletId: 'wallet-dest',
			originalTransactionId: 'recv-1',
			walletBalanceBefore: '70.00',
			walletBalanceAfter: '50.00',
		})
		expect(walletsById.get('wallet-sender')!.balance).toBe('100.00')
		expect(walletsById.get('wallet-dest')!.balance).toBe('50.00')
	})

	it('returns 404 when the user wallet does not exist', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Deposit,
			value: '10.00',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('missing-user', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})
})
