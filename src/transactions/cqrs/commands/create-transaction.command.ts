import {
	BadRequestException,
	ConflictException,
	Logger,
	NotFoundException,
} from '@nestjs/common'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { InjectDataSource } from '@nestjs/typeorm'
import { DataSource, type EntityManager, type Repository } from 'typeorm'
import { normalizeWalletAddress } from '../../../wallets/wallet-address.js'
import { Wallet } from '../../../wallets/wallets.entity.js'
import { WalletModel } from '../../../wallets/wallets.model.js'
import {
	CreateTransactionDto,
	CreateTransactionOperation,
	toLedgerOperation,
	TransactionResponseDto,
} from '../../dtos/index.js'
import {
	addAmount,
	formatAmount,
	parseAmount,
	subtractAmount,
} from '../../money.js'
import {
	Transaction,
	TransactionOperation,
	TransactionStatus,
} from '../../transactions.entity.js'
import {
	TransactionDomainError,
	TransactionModel,
} from '../../transactions.model.js'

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
	private readonly logger = new Logger(CreateTransactionHandler.name)

	constructor(
		@InjectDataSource()
		private readonly dataSource: DataSource,
	) {}

	async execute(
		command: CreateTransactionCommand,
	): Promise<TransactionResponseDto> {
		const { userId, data } = command
		this.logger.log('Creating transaction', {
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
				return this.deposited(manager, userId, data.value!)
			case CreateTransactionOperation.ReverseDeposit:
				return this.depositReversed(
					manager,
					userId,
					data.originalTransactionId!,
				)
			case CreateTransactionOperation.Transfer:
				return this.transferSent(
					manager,
					userId,
					data.value!,
					data.destinationAddressId!,
				)
			case CreateTransactionOperation.ReverseTransfer:
				return this.transferReversed(
					manager,
					userId,
					data.originalTransactionId!,
				)
			default:
				throw new BadRequestException('Operação não suportada')
		}
	}

	private async deposited(
		manager: EntityManager,
		userId: string,
		value: string,
	): Promise<Transaction> {
		const wallet = await this.lockWalletByUserId(manager, userId)
		const amount = formatAmount(parseAmount(value))
		const walletBalanceBefore = formatAmount(parseAmount(wallet.balance))
		const walletBalanceAfter = addAmount(walletBalanceBefore, amount)

		await this.updateBalance(manager, wallet.id, walletBalanceAfter)

		return this.insertTransaction(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(CreateTransactionOperation.Deposit),
			value: amount,
			walletBalanceBefore,
			walletBalanceAfter,
			walletId: wallet.id,
		})
	}

	private async depositReversed(
		manager: EntityManager,
		userId: string,
		originalTransactionId: string,
	): Promise<Transaction> {
		const wallet = await this.lockWalletByUserId(manager, userId)
		const originalTransaction = await this.requireOriginal(
			manager,
			originalTransactionId,
			TransactionOperation.Deposited,
			wallet.id,
		)
		await this.assertNotAlreadyReversed(manager, originalTransaction.id)

		const originalModel = TransactionModel.fromEntity(originalTransaction)
		const value = originalModel.reversalValue

		const walletModel = new WalletModel({
			userId: wallet.userId,
			balance: parseAmount(wallet.balance),
		})
		if (!walletModel.hasEnoughBalance(parseAmount(value))) {
			throw new BadRequestException('Saldo insuficiente')
		}

		const walletBalanceBefore = formatAmount(parseAmount(wallet.balance))
		const walletBalanceAfter = subtractAmount(walletBalanceBefore, value)
		await this.updateBalance(manager, wallet.id, walletBalanceAfter)

		return this.insertTransaction(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(
				CreateTransactionOperation.ReverseDeposit,
			),
			value,
			walletBalanceBefore,
			walletBalanceAfter,
			walletId: wallet.id,
			originalTransactionId: originalTransaction.id,
		})
	}

	private async transferSent(
		manager: EntityManager,
		userId: string,
		value: string,
		destinationAddressId: string,
	): Promise<Transaction> {
		const senderWalletLookup = await manager.getRepository(Wallet).findOne({
			where: { userId },
		})
		if (!senderWalletLookup) {
			throw new NotFoundException('Carteira não encontrada')
		}

		const destinationWalletLookup = await manager
			.getRepository(Wallet)
			.findOne({
				where: {
					addressId: normalizeWalletAddress(destinationAddressId),
				},
			})
		if (!destinationWalletLookup) {
			throw new NotFoundException('Carteira de destino não encontrada')
		}

		try {
			TransactionModel.assertDistinctWallets(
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

		const amount = formatAmount(parseAmount(value))
		const senderWalletModel = new WalletModel({
			userId: senderWallet.userId,
			balance: parseAmount(senderWallet.balance),
		})
		if (!senderWalletModel.hasEnoughBalance(parseAmount(amount))) {
			throw new BadRequestException('Saldo insuficiente')
		}

		const relatedTransactionId = await this.nextUuid(manager)

		const senderWalletBalanceBefore = formatAmount(
			parseAmount(senderWallet.balance),
		)
		const senderWalletBalanceAfter = subtractAmount(
			senderWalletBalanceBefore,
			amount,
		)
		const destinationWalletBalanceBefore = formatAmount(
			parseAmount(destinationWallet.balance),
		)
		const destinationWalletBalanceAfter = addAmount(
			destinationWalletBalanceBefore,
			amount,
		)

		await this.updateBalance(manager, senderWallet.id, senderWalletBalanceAfter)
		await this.updateBalance(
			manager,
			destinationWallet.id,
			destinationWalletBalanceAfter,
		)

		const transferSentTransaction = await this.insertTransaction(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(CreateTransactionOperation.Transfer),
			value: amount,
			walletBalanceBefore: senderWalletBalanceBefore,
			walletBalanceAfter: senderWalletBalanceAfter,
			walletId: senderWallet.id,
			relatedTransactionId,
		})

		await this.insertTransaction(manager, {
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

	private async transferReversed(
		manager: EntityManager,
		userId: string,
		originalTransactionId: string,
	): Promise<Transaction> {
		const senderWalletLookup = await manager.getRepository(Wallet).findOne({
			where: { userId },
		})
		if (!senderWalletLookup) {
			throw new NotFoundException('Carteira não encontrada')
		}

		const originalTransaction = await this.requireOriginal(
			manager,
			originalTransactionId,
			TransactionOperation.TransferSent,
			senderWalletLookup.id,
		)
		await this.assertNotAlreadyReversed(manager, originalTransaction.id)

		const originalModel = TransactionModel.fromEntity(originalTransaction)
		const value = originalModel.reversalValue

		const transferReceivedTransaction = await manager
			.getRepository(Transaction)
			.findOne({
				where: {
					relatedTransactionId: originalModel.relatedTransactionId!,
					operation: TransactionOperation.TransferReceived,
				},
			})
		if (!transferReceivedTransaction) {
			throw new NotFoundException(
				'Transação transfer_received relacionada não encontrada',
			)
		}

		const [senderWallet, destinationWallet] = await this.lockWalletsOrdered(
			manager,
			senderWalletLookup.id,
			transferReceivedTransaction.walletId,
		)

		const destinationWalletModel = new WalletModel({
			userId: destinationWallet.userId,
			balance: parseAmount(destinationWallet.balance),
		})
		if (!destinationWalletModel.hasEnoughBalance(parseAmount(value))) {
			throw new BadRequestException(
				'Saldo insuficiente na carteira de destino para reverter a transferência',
			)
		}

		const relatedTransactionId = await this.nextUuid(manager)

		const senderWalletBalanceBefore = formatAmount(
			parseAmount(senderWallet.balance),
		)
		const senderWalletBalanceAfter = addAmount(
			senderWalletBalanceBefore,
			value,
		)
		const destinationWalletBalanceBefore = formatAmount(
			parseAmount(destinationWallet.balance),
		)
		const destinationWalletBalanceAfter = subtractAmount(
			destinationWalletBalanceBefore,
			value,
		)

		await this.updateBalance(
			manager,
			senderWallet.id,
			senderWalletBalanceAfter,
		)
		await this.updateBalance(
			manager,
			destinationWallet.id,
			destinationWalletBalanceAfter,
		)

		const senderReversalTransaction = await this.insertTransaction(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(
				CreateTransactionOperation.ReverseTransfer,
			),
			value,
			walletBalanceBefore: senderWalletBalanceBefore,
			walletBalanceAfter: senderWalletBalanceAfter,
			walletId: senderWallet.id,
			originalTransactionId: originalTransaction.id,
			relatedTransactionId,
		})

		await this.insertTransaction(manager, {
			status: TransactionStatus.Success,
			operation: toLedgerOperation(
				CreateTransactionOperation.ReverseTransfer,
			),
			value,
			walletBalanceBefore: destinationWalletBalanceBefore,
			walletBalanceAfter: destinationWalletBalanceAfter,
			walletId: destinationWallet.id,
			sourceWalletId: senderWallet.id,
			originalTransactionId: transferReceivedTransaction.id,
			relatedTransactionId,
		})

		return senderReversalTransaction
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
		const firstWallet = await this.lockWalletById(manager, firstWalletId)
		const secondWallet = await this.lockWalletById(manager, secondWalletId)
		const senderWallet =
			firstWallet.id === senderWalletId ? firstWallet : secondWallet
		const destinationWallet =
			firstWallet.id === destinationWalletId ? firstWallet : secondWallet
		return [senderWallet, destinationWallet]
	}

	private async lockWalletByUserId(
		manager: EntityManager,
		userId: string,
	): Promise<Wallet> {
		const wallet = await manager
			.getRepository(Wallet)
			.createQueryBuilder('wallet')
			.setLock('pessimistic_write')
			.where('wallet.user_id = :userId', { userId })
			.getOne()
		if (!wallet) {
			throw new NotFoundException('Carteira não encontrada')
		}
		return wallet
	}

	private async lockWalletById(
		manager: EntityManager,
		id: string,
	): Promise<Wallet> {
		const wallet = await manager
			.getRepository(Wallet)
			.createQueryBuilder('wallet')
			.setLock('pessimistic_write')
			.where('wallet.id = :id', { id })
			.getOne()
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
		const originalTransaction = await manager
			.getRepository(Transaction)
			.findOne({
				where: { id },
			})
		if (!originalTransaction) {
			throw new NotFoundException('Transação original não encontrada')
		}

		const originalModel = TransactionModel.fromEntity(originalTransaction)
		if (!originalModel.belongsToWallet(walletId)) {
			throw new NotFoundException('Transação original não encontrada')
		}

		try {
			originalModel.assertReversible(expectedOperation)
		} catch (error) {
			throw mapTransactionDomainError(error)
		}

		return originalTransaction
	}

	private async assertNotAlreadyReversed(
		manager: EntityManager,
		originalTransactionId: string,
	): Promise<void> {
		const alreadyReversed = await manager.getRepository(Transaction).exists({
			where: { originalTransactionId },
		})
		if (alreadyReversed) {
			throw new ConflictException('Transação já foi revertida')
		}
	}

	private async updateBalance(
		manager: EntityManager,
		walletId: string,
		balance: string,
	): Promise<void> {
		await manager.getRepository(Wallet).update({ id: walletId }, { balance })
	}

	private async insertTransaction(
		manager: EntityManager,
		data: Partial<Transaction>,
	): Promise<Transaction> {
		const transactionRepository: Repository<Transaction> =
			manager.getRepository(Transaction)
		return transactionRepository.save(transactionRepository.create(data))
	}

	private async nextUuid(manager: EntityManager): Promise<string> {
		const rows = (await manager.query('SELECT uuidv7() AS id')) as Array<{
			id: string
		}>
		return rows[0]!.id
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
