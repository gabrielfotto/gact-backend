import type {
	TransactionOperation,
	TransactionStatus,
} from '../transactions.entity.js'

export class TransactionResponseDto {
	id!: string
	status!: TransactionStatus
	operation!: TransactionOperation
	value!: string
	balanceBefore!: string
	balanceAfter!: string
	walletId!: string
	sourceWalletId?: string | null
	originalTransactionId?: string | null
	relatedTransactionId?: string | null
	createdAt!: Date
}
