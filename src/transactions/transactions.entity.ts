import {
	Column,
	CreateDateColumn,
	Entity,
	JoinColumn,
	ManyToOne,
	PrimaryGeneratedColumn,
	UpdateDateColumn,
} from 'typeorm'
import { Wallet } from '../wallets/wallets.entity.js'

export enum TransactionStatus {
	Pending = 'pending',
	Success = 'success',
}

export enum TransactionOperation {
	Deposit = 'deposit',
	DepositReversal = 'deposit_reversal',
	Transfer = 'transfer',
	TransferReversal = 'transfer_reversal',
}

@Entity('transactions')
export class Transaction {
	@PrimaryGeneratedColumn('uuid')
	id: string

	@Column({ type: 'enum', enum: TransactionStatus })
	status: TransactionStatus

	@Column({ type: 'enum', enum: TransactionOperation })
	operation: TransactionOperation

	@Column({ name: 'balance_before', type: 'numeric', precision: 18, scale: 2 })
	balanceBefore: string

	@Column({ name: 'balance_after', type: 'numeric', precision: 18, scale: 2 })
	balanceAfter: string

	@Column({ name: 'wallet_id' })
	walletId: string

	@ManyToOne(() => Wallet, (wallet) => wallet.transactions, {
		onDelete: 'CASCADE',
	})
	@JoinColumn({ name: 'wallet_id' })
	wallet: Wallet

	@CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
	createdAt: Date

	@UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
	updatedAt: Date
}
