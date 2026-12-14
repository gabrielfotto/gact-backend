import {
	BadRequestException,
	ConflictException,
	Logger,
	NotFoundException,
} from '@nestjs/common'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { InjectDataSource } from '@nestjs/typeorm'
import { DataSource, type EntityManager } from 'typeorm'
import { normalizeWalletAddress } from '../../../wallets/wallet-address.js'
import { Wallet } from '../../../wallets/wallets.entity.js'
import { WalletDomain } from '../../../wallets/wallets.domain.js'
import { WalletRepository } from '../../../wallets/wallets.repository.js'
import {
	CreateTransactionDto,
	CreateTransactionOperation,
	toLedgerOperation,
	TransactionResponseDto,
} from '../../dtos/index.js'
import { addAmount, formatAmount, subtractAmount } from '../../money.js'
import {
	Transaction,
	TransactionOperation,
	TransactionStatus,
} from '../../transactions.entity.js'
import {
	TransactionDomainError,
	TransactionDomain,
} from '../../transactions.domain.js'
import { TransactionRepository } from '../../transactions.repository.js'

export class CreateTransactionCommand {
	constructor(
		public readonly userId: string,
		public readonly data: CreateTransactionDto,
	) {}
}

@CommandHandler(CreateTransactionCommand)
export class CreateTransactionHandler implements ICommandHandler<
	CreateTransactionCommand,
	TransactionResponseDto
> {
	private readonly logger = new Logger('Criação de transação')

	constructor(
		@InjectDataSource()
		private readonly dataSource: DataSource,
		private readonly wallets: WalletRepository,
		private readonly transactions: TransactionRepository,
	) {}

	async execute(
		command: CreateTransactionCommand,
	): Promise<TransactionResponseDto> {
		const { userId, data } = command
		this.logger.log('Criando transação', {
			userId,
			operation: data.operation,
		})

		const savedTransaction = await this.dataSource.transaction(manager =>
			this.run(manager, userId, data),
		)

		return toResponse(savedTransaction)
	}

	private async run(
		manager: EntityManager,
		userId: string,
		data: CreateTransactionDto,
	): Promise<Transaction> {
		switch (data.operation) {
			case CreateTransactionOperation.Deposit:
				return this.deposit(manager, userId, data.value!)
			case CreateTransactionOperation.ReverseDeposit:
				return this.reverseDeposit(manager, userId, data.originalTransactionId!)
			case CreateTransactionOperation.Transfer:
				return this.transfer(
					manager,
					userId,
					data.value!,
					data.destinationAddressId!,
				)
			case CreateTransactionOperation.ReturnTransfer:
				return this.returnTransfer(
					manager,
					userId,
					data.originalTransactionId!,
				)
			default:
				throw new BadRequestException('Operação não suportada')
		}
	}

	private async deposit(
		manager: EntityManager,
		userId: string,
		value: string,
	): Promise<Transaction> {
		const wallet = await this.requireLockedWalletByUserId(manager, userId)
		const amount = formatAmount(value)
		const walletBalanceBefore = formatAmount(wallet.balance)
		const walletBalanceAfter = addAmount(walletBalanceBefore, amount)

		await this.wallets.updateBalance(manager, wallet.id, walletBalanceAfter)

		return this.transactions.insert(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(CreateTransactionOperation.Deposit),
			value: amount,
			walletBalanceBefore,
			walletBalanceAfter,
			walletId: wallet.id,
		})
	}

	private async reverseDeposit(
		manager: EntityManager,
		userId: string,
		originalTransactionId: string,
	): Promise<Transaction> {
		const wallet = await this.requireLockedWalletByUserId(manager, userId)
		const originalTransaction = await this.requireOriginal(
			manager,
			originalTransactionId,
			TransactionOperation.Deposited,
			wallet.id,
		)
		await this.assertNotAlreadyReversed(manager, originalTransaction.id)

		const transactionDomain = TransactionDomain.fromEntity(originalTransaction)
		const value = transactionDomain.reversalValue

		const walletDomain = new WalletDomain({
			userId: wallet.userId,
			balance: wallet.balance,
		})
		if (!walletDomain.hasEnoughBalance(value)) {
			throw new BadRequestException('Saldo insuficiente')
		}

		const walletBalanceBefore = formatAmount(wallet.balance)
		const walletBalanceAfter = subtractAmount(walletBalanceBefore, value)
		await this.wallets.updateBalance(manager, wallet.id, walletBalanceAfter)

		return this.transactions.insert(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(CreateTransactionOperation.ReverseDeposit),
			value,
			walletBalanceBefore,
			walletBalanceAfter,
			walletId: wallet.id,
			originalTransactionId: originalTransaction.id,
		})
	}

	private async transfer(
		manager: EntityManager,
		userId: string,
		value: string,
		destinationAddressId: string,
	): Promise<Transaction> {
		const senderWalletLookup = await this.wallets.findByUserId(manager, userId)
		if (!senderWalletLookup) {
			throw new NotFoundException('Carteira não encontrada')
		}

		const destinationWalletLookup = await this.wallets.findByAddressId(
			manager,
			normalizeWalletAddress(destinationAddressId),
		)
		if (!destinationWalletLookup) {
			throw new NotFoundException('Carteira de destino não encontrada')
		}

		try {
			TransactionDomain.assertDistinctWallets(
				senderWalletLookup.id,
				destinationWalletLookup.id,
			)
		} catch (error) {
			throw mapTransactionDomainError(error)
		}

		const [senderWallet, destinationWallet] = await this.lockWalletsOrdered(
			manager,
			senderWalletLookup.id,
			destinationWalletLookup.id,
		)

		const amount = formatAmount(value)
		const senderWalletDomain = new WalletDomain({
			userId: senderWallet.userId,
			balance: senderWallet.balance,
		})
		if (!senderWalletDomain.hasEnoughBalance(amount)) {
			throw new BadRequestException('Saldo insuficiente')
		}

		const relatedTransactionId = await this.transactions.nextUuid(manager)

		const senderWalletBalanceBefore = formatAmount(senderWallet.balance)
		const senderWalletBalanceAfter = subtractAmount(
			senderWalletBalanceBefore,
			amount,
		)
		const destinationWalletBalanceBefore = formatAmount(
			destinationWallet.balance,
		)
		const destinationWalletBalanceAfter = addAmount(
			destinationWalletBalanceBefore,
			amount,
		)

		await this.wallets.updateBalance(
			manager,
			senderWallet.id,
			senderWalletBalanceAfter,
		)
		await this.wallets.updateBalance(
			manager,
			destinationWallet.id,
			destinationWalletBalanceAfter,
		)

		const transferSentTransaction = await this.transactions.insert(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(CreateTransactionOperation.Transfer),
			value: amount,
			walletBalanceBefore: senderWalletBalanceBefore,
			walletBalanceAfter: senderWalletBalanceAfter,
			walletId: senderWallet.id,
			relatedTransactionId,
		})

		await this.transactions.insert(manager, {
			status: TransactionStatus.Success,
			operation: TransactionOperation.TransferReceived,
			value: amount,
			walletBalanceBefore: destinationWalletBalanceBefore,
			walletBalanceAfter: destinationWalletBalanceAfter,
			walletId: destinationWallet.id,
			sourceWalletId: senderWallet.id,
			relatedTransactionId,
		})

		return transferSentTransaction
	}

	private async returnTransfer(
		manager: EntityManager,
		userId: string,
		originalTransactionId: string,
	): Promise<Transaction> {
		const destinationWalletLookup = await this.wallets.findByUserId(
			manager,
			userId,
		)
		if (!destinationWalletLookup) {
			throw new NotFoundException('Carteira não encontrada')
		}

		const originalTransaction = await this.requireOriginal(
			manager,
			originalTransactionId,
			TransactionOperation.TransferReceived,
			destinationWalletLookup.id,
		)
		await this.assertNotAlreadyReversed(manager, originalTransaction.id)

		const transactionDomain = TransactionDomain.fromEntity(originalTransaction)
		const value = transactionDomain.reversalValue

		const transferSentTransaction = await this.transactions.findTransferSent(
			manager,
			transactionDomain.relatedTransactionId!,
		)
		if (!transferSentTransaction) {
			throw new NotFoundException(
				'Transação transfer_sent relacionada não encontrada',
			)
		}
		await this.assertNotAlreadyReversed(manager, transferSentTransaction.id)

		const [senderWallet, destinationWallet] = await this.lockWalletsOrdered(
			manager,
			transferSentTransaction.walletId,
			destinationWalletLookup.id,
		)

		const destinationWalletDomain = new WalletDomain({
			userId: destinationWallet.userId,
			balance: destinationWallet.balance,
		})
		if (!destinationWalletDomain.hasEnoughBalance(value)) {
			throw new BadRequestException(
				'Saldo insuficiente para devolver a transferência',
			)
		}

		const relatedTransactionId = await this.transactions.nextUuid(manager)

		const destinationWalletBalanceBefore = formatAmount(
			destinationWallet.balance,
		)
		const destinationWalletBalanceAfter = subtractAmount(
			destinationWalletBalanceBefore,
			value,
		)
		const senderWalletBalanceBefore = formatAmount(senderWallet.balance)
		const senderWalletBalanceAfter = addAmount(senderWalletBalanceBefore, value)

		await this.wallets.updateBalance(
			manager,
			destinationWallet.id,
			destinationWalletBalanceAfter,
		)
		await this.wallets.updateBalance(
			manager,
			senderWallet.id,
			senderWalletBalanceAfter,
		)

		const destinationReturnTransaction = await this.transactions.insert(
			manager,
			{
				status: TransactionStatus.Success,
				operation: toLedgerOperation(CreateTransactionOperation.ReturnTransfer),
				value,
				walletBalanceBefore: destinationWalletBalanceBefore,
				walletBalanceAfter: destinationWalletBalanceAfter,
				walletId: destinationWallet.id,
				originalTransactionId: originalTransaction.id,
				relatedTransactionId,
			},
		)

		await this.transactions.insert(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(CreateTransactionOperation.ReturnTransfer),
			value,
			walletBalanceBefore: senderWalletBalanceBefore,
			walletBalanceAfter: senderWalletBalanceAfter,
			walletId: senderWallet.id,
			sourceWalletId: destinationWallet.id,
			originalTransactionId: transferSentTransaction.id,
			relatedTransactionId,
		})

		return destinationReturnTransaction
	}

	private async lockWalletsOrdered(
		manager: EntityManager,
		senderWalletId: string,
		destinationWalletId: string,
	): Promise<[Wallet, Wallet]> {
		const [firstWalletId, secondWalletId] =
			senderWalletId < destinationWalletId
				? [senderWalletId, destinationWalletId]
				: [destinationWalletId, senderWalletId]
		const firstWallet = await this.requireLockedWalletById(
			manager,
			firstWalletId,
		)
		const secondWallet = await this.requireLockedWalletById(
			manager,
			secondWalletId,
		)
		const senderWallet =
			firstWallet.id === senderWalletId ? firstWallet : secondWallet
		const destinationWallet =
			firstWallet.id === destinationWalletId ? firstWallet : secondWallet
		return [senderWallet, destinationWallet]
	}

	private async requireLockedWalletByUserId(
		manager: EntityManager,
		userId: string,
	): Promise<Wallet> {
		const wallet = await this.wallets.lockByUserId(manager, userId)
		if (!wallet) {
			throw new NotFoundException('Carteira não encontrada')
		}
		return wallet
	}

	private async requireLockedWalletById(
		manager: EntityManager,
		id: string,
	): Promise<Wallet> {
		const wallet = await this.wallets.lockById(manager, id)
		if (!wallet) {
			throw new NotFoundException('Carteira não encontrada')
		}
		return wallet
	}

	private async requireOriginal(
		manager: EntityManager,
		id: string,
		expectedOperation: TransactionOperation,
		walletId: string,
	): Promise<Transaction> {
		const originalTransaction = await this.transactions.findById(manager, id)
		if (!originalTransaction) {
			throw new NotFoundException('Transação original não encontrada')
		}

		const transactionDomain = TransactionDomain.fromEntity(originalTransaction)
		if (!transactionDomain.belongsToWallet(walletId)) {
			throw new NotFoundException('Transação original não encontrada')
		}

		try {
			transactionDomain.assertReversible(expectedOperation)
		} catch (error) {
			throw mapTransactionDomainError(error)
		}

		return originalTransaction
	}

	private async assertNotAlreadyReversed(
		manager: EntityManager,
		originalTransactionId: string,
	): Promise<void> {
		const alreadyReversed = await this.transactions.existsReversal(
			manager,
			originalTransactionId,
		)
		if (alreadyReversed) {
			throw new ConflictException('Transação já foi revertida')
		}
	}
}

function toResponse(transaction: Transaction): TransactionResponseDto {
	return {
		id: transaction.id,
		status: transaction.status,
		operation: transaction.operation,
		value: transaction.value,
		walletBalanceBefore: transaction.walletBalanceBefore,
		walletBalanceAfter: transaction.walletBalanceAfter,
		walletId: transaction.walletId,
		sourceWalletId: transaction.sourceWalletId ?? null,
		originalTransactionId: transaction.originalTransactionId ?? null,
		relatedTransactionId: transaction.relatedTransactionId ?? null,
		createdAt: transaction.createdAt,
	}
}

function mapTransactionDomainError(error: unknown): never {
	if (!(error instanceof TransactionDomainError)) {
		throw error
	}
	if (error.code === 'missing_related') {
		throw new ConflictException(error.message)
	}
	throw new BadRequestException(error.message)
}
