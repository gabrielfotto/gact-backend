import { formatAmount, parseAmount } from './money.js'
import {
	type Transaction,
	TransactionOperation,
	TransactionStatus,
} from './transactions.entity.js'

export type TransactionDomainErrorCode =
	| 'wrong_operation'
	| 'not_success'
	| 'missing_related'
	| 'same_wallet'

export class TransactionDomainError extends Error {
	constructor(
		message: string,
		public readonly code: TransactionDomainErrorCode,
	) {
		super(message)
		this.name = 'TransactionDomainError'
	}
}

export class TransactionModel {
	id!: string
	status!: TransactionStatus
	operation!: TransactionOperation
	value!: string
	walletId!: string
	relatedTransactionId?: string | null

	constructor(data: Partial<TransactionModel>) {
		Object.assign(this, data)
	}

	static fromEntity(transaction: Transaction): TransactionModel {
		return new TransactionModel({
			id: transaction.id,
			status: transaction.status,
			operation: transaction.operation,
			value: transaction.value,
			walletId: transaction.walletId,
			relatedTransactionId: transaction.relatedTransactionId ?? null,
		})
	}

	belongsToWallet(walletId: string): boolean {
		return this.walletId === walletId
	}

	/** Valor integral usado em estorno absoluto. */
	get reversalValue(): string {
		return formatAmount(parseAmount(this.value))
	}

	assertReversible(expectedOperation: TransactionOperation): void {
		if (this.operation !== expectedOperation) {
			throw new TransactionDomainError(
				`A transação original deve ser do tipo ${expectedOperation}`,
				'wrong_operation',
			)
		}
		if (this.status !== TransactionStatus.Success) {
			throw new TransactionDomainError(
				'A transação original não está com status success',
				'not_success',
			)
		}
		if (
			expectedOperation === TransactionOperation.TransferSent &&
			!this.relatedTransactionId
		) {
			throw new TransactionDomainError(
				'A transferência original não possui a transação relacionada',
				'missing_related',
			)
		}
	}

	static assertDistinctWallets(
		senderWalletId: string,
		destinationWalletId: string,
	): void {
		if (senderWalletId === destinationWalletId) {
			throw new TransactionDomainError(
				'Não é possível transferir para a mesma carteira',
				'same_wallet',
			)
		}
	}
}
