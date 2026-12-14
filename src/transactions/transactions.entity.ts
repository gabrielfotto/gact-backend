import {
	Column,
	CreateDateColumn,
	Entity,
	JoinColumn,
	ManyToOne,
	PrimaryColumn,
	type Relation,
	UpdateDateColumn,
} from 'typeorm'
import { Wallet } from '../wallets/wallets.entity.js'

export enum TransactionStatus {
	Pending = 'pending',
	Success = 'success',
}

export enum TransactionOperation {
	Deposited = 'deposited',
	DepositReversed = 'deposit_reversed',
	TransferSent = 'transfer_sent',
	TransferReceived = 'transfer_received',
	TransferReversed = 'transfer_reversed',
	TransferReturned = 'transfer_returned',
}

@Entity('transactions')
export class Transaction {
	@PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
	id: string

	@Column({ type: 'enum', enum: TransactionStatus })
	status: TransactionStatus

	@Column({ type: 'enum', enum: TransactionOperation })
	operation: TransactionOperation

	@Column({ type: 'numeric', precision: 18, scale: 2 })
	value: string

	@Column({
		name: 'wallet_balance_before',
		type: 'numeric',
		precision: 18,
		scale: 2,
	})
	walletBalanceBefore: string

	@Column({
		name: 'wallet_balance_after',
		type: 'numeric',
		precision: 18,
		scale: 2,
	})
	walletBalanceAfter: string

	@Column({ name: 'wallet_id' })
	walletId: string

	@ManyToOne(() => Wallet, wallet => wallet.transactions, {
		onDelete: 'CASCADE',
	})
	@JoinColumn({ name: 'wallet_id' })
	wallet: Relation<Wallet>

	@Column({ name: 'source_wallet_id', type: 'uuid', nullable: true })
	sourceWalletId?: string | null

	@ManyToOne(() => Wallet, { nullable: true, onDelete: 'SET NULL' })
	@JoinColumn({ name: 'source_wallet_id' })
	sourceWallet?: Relation<Wallet> | null

	@Column({ name: 'original_transaction_id', type: 'uuid', nullable: true })
	originalTransactionId?: string | null

	@ManyToOne(() => Transaction, { nullable: true, onDelete: 'SET NULL' })
	@JoinColumn({ name: 'original_transaction_id' })
	originalTransaction?: Relation<Transaction> | null

	@Column({ name: 'related_transaction_id', type: 'uuid', nullable: true })
	relatedTransactionId?: string | null

	@CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
	createdAt: Date

	@UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
	updatedAt: Date
}
