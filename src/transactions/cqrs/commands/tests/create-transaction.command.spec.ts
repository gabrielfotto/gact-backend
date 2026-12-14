import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Wallet } from '../../../../wallets/wallets.entity.js'
import { WalletRepository } from '../../../../wallets/wallets.repository.js'
import { CreateTransactionDto } from '../../../dtos/create-transaction.dto.js'
import { CreateTransactionOperation } from '../../../dtos/index.js'
import {
	Transaction,
	TransactionOperation,
	TransactionStatus,
} from '../../../transactions.entity.js'
import { TransactionRepository } from '../../../transactions.repository.js'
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

	const wallets = {
		findByUserId: vi.fn(),
		findByAddressId: vi.fn(),
		lockByUserId: vi.fn(),
		lockById: vi.fn(),
		updateBalance: vi.fn(),
	}

	const transactionsRepo = {
		findById: vi.fn(),
		findTransferReceived: vi.fn(),
		findTransferSent: vi.fn(),
		existsReversal: vi.fn(),
		insert: vi.fn(),
		nextUuid: vi.fn(),
	}

	const manager = {}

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

		wallets.findByUserId.mockImplementation(
			async (_manager: unknown, userId: string) =>
				walletsByUserId.get(userId) ?? null,
		)
		wallets.findByAddressId.mockImplementation(
			async (_manager: unknown, addressId: string) =>
				walletsByAddress.get(addressId) ?? null,
		)
		wallets.lockByUserId.mockImplementation(
			async (_manager: unknown, userId: string) =>
				walletsByUserId.get(userId) ?? null,
		)
		wallets.lockById.mockImplementation(
			async (_manager: unknown, id: string) => walletsById.get(id) ?? null,
		)
		wallets.updateBalance.mockImplementation(
			async (_manager: unknown, walletId: string, balance: string) => {
				const wallet = walletsById.get(walletId)
				if (wallet) wallet.balance = balance
			},
		)

		transactionsRepo.findById.mockImplementation(
			async (_manager: unknown, id: string) =>
				transactions.find(tx => tx.id === id) ?? null,
		)
		transactionsRepo.findTransferReceived.mockImplementation(
			async (_manager: unknown, relatedTransactionId: string) =>
				transactions.find(
					tx =>
						tx.relatedTransactionId === relatedTransactionId &&
						tx.operation === TransactionOperation.TransferReceived,
				) ?? null,
		)
		transactionsRepo.findTransferSent.mockImplementation(
			async (_manager: unknown, relatedTransactionId: string) =>
				transactions.find(
					tx =>
						tx.relatedTransactionId === relatedTransactionId &&
						tx.operation === TransactionOperation.TransferSent,
				) ?? null,
		)
		transactionsRepo.existsReversal.mockImplementation(
			async (_manager: unknown, originalTransactionId: string) =>
				transactions.some(
					tx => tx.originalTransactionId === originalTransactionId,
				),
		)
		transactionsRepo.insert.mockImplementation(
			async (_manager: unknown, value: Partial<Transaction>) => {
				const saved = {
					id: `tx-${transactions.length + 1}`,
					createdAt: new Date('2026-01-01T00:00:00.000Z'),
					updatedAt: new Date('2026-01-01T00:00:00.000Z'),
					...value,
				} as Transaction
				transactions.push(saved)
				return saved
			},
		)
		transactionsRepo.nextUuid.mockResolvedValue('related-1')

		handler = new CreateTransactionHandler(
			dataSource as never,
			wallets as unknown as WalletRepository,
			transactionsRepo as unknown as TransactionRepository,
		)
	})

	it('credita a carteira no depósito e retorna os saldos', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Deposit,
			value: '25.50',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-1', dto),
		)

		expect(result).toMatchObject({
			operation: TransactionOperation.Deposited,
			status: TransactionStatus.Success,
			value: '25.50',
			walletBalanceBefore: '100.00',
			walletBalanceAfter: '125.50',
			walletId: 'wallet-sender',
		})
		expect(walletsById.get('wallet-sender')!.balance).toBe('125.50')
		expect(wallets.updateBalance).toHaveBeenCalledWith(
			manager,
			'wallet-sender',
			'125.50',
		)
	})

	it('cria transfer_sent e transfer_received e atualiza as duas carteiras', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Transfer,
			value: '40.00',
			destinationAddressId: '7k2m9xqh',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-1', dto),
		)

		expect(wallets.findByAddressId).toHaveBeenCalledWith(manager, '7K2M9XQH')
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

	it('rejeita transferência com saldo insuficiente', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Transfer,
			value: '150.00',
			destinationAddressId: '7K2M9XQH',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
		expect(transactions).toHaveLength(0)
	})

	it('rejeita transferência para a própria carteira', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Transfer,
			value: '10.00',
			destinationAddressId: 'sender01',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
	})

	it('estorna um depósito pelo valor original', async () => {
		transactions.push({
			id: 'deposit-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.Deposited,
			value: '30.00',
			walletBalanceBefore: '70.00',
			walletBalanceAfter: '100.00',
			walletId: 'wallet-sender',
			createdAt: new Date(),
			updatedAt: new Date(),
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: 'deposit-1',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-1', dto),
		)

		expect(result).toMatchObject({
			operation: TransactionOperation.DepositReversed,
			value: '30.00',
			walletBalanceBefore: '100.00',
			walletBalanceAfter: '70.00',
			originalTransactionId: 'deposit-1',
		})
		expect(walletsById.get('wallet-sender')!.balance).toBe('70.00')
	})

	it('rejeita um segundo estorno de depósito', async () => {
		transactions.push(
			{
				id: 'deposit-1',
				status: TransactionStatus.Success,
				operation: TransactionOperation.Deposited,
				value: '30.00',
				walletBalanceBefore: '70.00',
				walletBalanceAfter: '100.00',
				walletId: 'wallet-sender',
			} as Transaction,
			{
				id: 'rev-1',
				status: TransactionStatus.Success,
				operation: TransactionOperation.DepositReversed,
				value: '30.00',
				walletBalanceBefore: '100.00',
				walletBalanceAfter: '70.00',
				walletId: 'wallet-sender',
				originalTransactionId: 'deposit-1',
			} as Transaction,
		)
		walletsById.get('wallet-sender')!.balance = '70.00'

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: 'deposit-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(ConflictException)
	})

	it('devolve um transfer_received nas duas carteiras', async () => {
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
		transactionsRepo.nextUuid.mockResolvedValue('return-pair')

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'recv-1',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-2', dto),
		)

		expect(result).toMatchObject({
			operation: TransactionOperation.TransferReturned,
			value: '20.00',
			walletBalanceBefore: '70.00',
			walletBalanceAfter: '50.00',
			originalTransactionId: 'recv-1',
			relatedTransactionId: 'return-pair',
		})
		expect(transactions).toHaveLength(4)
		expect(transactions[3]).toMatchObject({
			operation: TransactionOperation.TransferReturned,
			walletId: 'wallet-sender',
			sourceWalletId: 'wallet-dest',
			originalTransactionId: 'sent-1',
			walletBalanceBefore: '80.00',
			walletBalanceAfter: '100.00',
		})
		expect(walletsById.get('wallet-sender')!.balance).toBe('100.00')
		expect(walletsById.get('wallet-dest')!.balance).toBe('50.00')
	})

	it('retorna 404 quando a carteira do usuário não existe', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Deposit,
			value: '10.00',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('missing-user', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('permite depósito quando o saldo da carteira é negativo', async () => {
		walletsById.get('wallet-sender')!.balance = '-10.00'

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Deposit,
			value: '25.00',
		})

		const result = await handler.execute(
			new CreateTransactionCommand('user-1', dto),
		)

		expect(result).toMatchObject({
			walletBalanceBefore: '-10.00',
			walletBalanceAfter: '15.00',
			value: '25.00',
		})
		expect(walletsById.get('wallet-sender')!.balance).toBe('15.00')
	})

	it('rejeita reverse_deposit com saldo insuficiente', async () => {
		transactions.push({
			id: 'deposit-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.Deposited,
			value: '30.00',
			walletBalanceBefore: '0.00',
			walletBalanceAfter: '30.00',
			walletId: 'wallet-sender',
		} as Transaction)
		walletsById.get('wallet-sender')!.balance = '10.00'

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: 'deposit-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
		expect(transactions).toHaveLength(1)
	})

	it('rejeita reverse_deposit quando a transação original não existe', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: 'missing-deposit',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('rejeita reverse_deposit quando a original é de outra carteira', async () => {
		transactions.push({
			id: 'deposit-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.Deposited,
			value: '30.00',
			walletBalanceBefore: '0.00',
			walletBalanceAfter: '30.00',
			walletId: 'wallet-dest',
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: 'deposit-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('rejeita reverse_deposit quando a operação original é inválida', async () => {
		transactions.push({
			id: 'sent-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.TransferSent,
			value: '30.00',
			walletBalanceBefore: '100.00',
			walletBalanceAfter: '70.00',
			walletId: 'wallet-sender',
			relatedTransactionId: 'pair-1',
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: 'sent-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
	})

	it('rejeita reverse_deposit quando o status original não é success', async () => {
		transactions.push({
			id: 'deposit-1',
			status: TransactionStatus.Pending,
			operation: TransactionOperation.Deposited,
			value: '30.00',
			walletBalanceBefore: '0.00',
			walletBalanceAfter: '30.00',
			walletId: 'wallet-sender',
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReverseDeposit,
			originalTransactionId: 'deposit-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
	})

	it('rejeita transferência quando a carteira de destino não existe', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Transfer,
			value: '10.00',
			destinationAddressId: 'MISSING1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('rejeita transferência quando a carteira de origem não existe', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Transfer,
			value: '10.00',
			destinationAddressId: '7K2M9XQH',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('missing-user', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('trava as carteiras em ordem de id na transferência', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.Transfer,
			value: '10.00',
			destinationAddressId: '7K2M9XQH',
		})

		await handler.execute(new CreateTransactionCommand('user-1', dto))

		expect(wallets.lockById.mock.calls.map(call => call[1])).toEqual([
			'wallet-dest',
			'wallet-sender',
		])
	})

	it('rejeita return_transfer quando já foi devolvida', async () => {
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
			{
				id: 'return-1',
				status: TransactionStatus.Success,
				operation: TransactionOperation.TransferReturned,
				value: '20.00',
				walletBalanceBefore: '70.00',
				walletBalanceAfter: '50.00',
				walletId: 'wallet-dest',
				originalTransactionId: 'recv-1',
			} as Transaction,
		)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'recv-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-2', dto)),
		).rejects.toBeInstanceOf(ConflictException)
	})

	it('rejeita return_transfer quando a transferência já foi estornada', async () => {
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
			{
				id: 'rev-1',
				status: TransactionStatus.Success,
				operation: TransactionOperation.TransferReversed,
				value: '20.00',
				walletBalanceBefore: '80.00',
				walletBalanceAfter: '100.00',
				walletId: 'wallet-sender',
				originalTransactionId: 'sent-1',
			} as Transaction,
		)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'recv-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-2', dto)),
		).rejects.toBeInstanceOf(ConflictException)
	})

	it('rejeita return_transfer com saldo insuficiente no destino', async () => {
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
		walletsById.get('wallet-dest')!.balance = '5.00'

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'recv-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-2', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
	})

	it('rejeita return_transfer quando transfer_sent não existe', async () => {
		transactions.push({
			id: 'recv-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.TransferReceived,
			value: '20.00',
			walletBalanceBefore: '50.00',
			walletBalanceAfter: '70.00',
			walletId: 'wallet-dest',
			sourceWalletId: 'wallet-sender',
			relatedTransactionId: 'pair-1',
		} as Transaction)
		walletsById.get('wallet-dest')!.balance = '70.00'

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'recv-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-2', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('rejeita return_transfer quando a original não existe', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'missing-recv',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-2', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('rejeita return_transfer quando a original é de outra carteira', async () => {
		transactions.push({
			id: 'recv-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.TransferReceived,
			value: '20.00',
			walletBalanceBefore: '50.00',
			walletBalanceAfter: '70.00',
			walletId: 'wallet-sender',
			relatedTransactionId: 'pair-1',
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'recv-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-2', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('rejeita return_transfer quando a operação original é transfer_sent', async () => {
		transactions.push({
			id: 'sent-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.TransferSent,
			value: '20.00',
			walletBalanceBefore: '100.00',
			walletBalanceAfter: '80.00',
			walletId: 'wallet-dest',
			relatedTransactionId: 'pair-1',
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'sent-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-2', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
	})

	it('rejeita return_transfer sem relatedTransactionId', async () => {
		transactions.push({
			id: 'recv-1',
			status: TransactionStatus.Success,
			operation: TransactionOperation.TransferReceived,
			value: '20.00',
			walletBalanceBefore: '50.00',
			walletBalanceAfter: '70.00',
			walletId: 'wallet-dest',
			relatedTransactionId: null,
		} as Transaction)

		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'recv-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-2', dto)),
		).rejects.toBeInstanceOf(ConflictException)
	})

	it('rejeita return_transfer quando a carteira de destino não existe', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: CreateTransactionOperation.ReturnTransfer,
			originalTransactionId: 'recv-1',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('missing-user', dto)),
		).rejects.toBeInstanceOf(NotFoundException)
	})

	it('rejeita operações não suportadas', async () => {
		const dto = Object.assign(new CreateTransactionDto(), {
			operation: 'unsupported' as CreateTransactionOperation,
			value: '10.00',
		})

		await expect(
			handler.execute(new CreateTransactionCommand('user-1', dto)),
		).rejects.toBeInstanceOf(BadRequestException)
	})
})
