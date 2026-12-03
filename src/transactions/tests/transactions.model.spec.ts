import { describe, expect, it } from 'vitest'
import {
	Transaction,
	TransactionOperation,
	TransactionStatus,
} from '../transactions.entity.js'
import {
	TransactionDomainError,
	TransactionModel,
} from '../transactions.model.js'

function buildTransaction(
	overrides: Partial<Transaction> = {},
): Transaction {
	return {
		id: 'tx-1',
		status: TransactionStatus.Success,
		operation: TransactionOperation.Deposited,
		value: '30.5',
		walletBalanceBefore: '0.00',
		walletBalanceAfter: '30.50',
		walletId: 'wallet-1',
		createdAt: new Date(),
		updatedAt: new Date(),
		...overrides,
	} as Transaction
}

describe('TransactionModel', () => {
	it('belongsToWallet compares wallet ownership', () => {
		const model = TransactionModel.fromEntity(buildTransaction())
		expect(model.belongsToWallet('wallet-1')).toBe(true)
		expect(model.belongsToWallet('wallet-2')).toBe(false)
	})

	it('reversalValue formats the absolute original amount', () => {
		const model = TransactionModel.fromEntity(buildTransaction())
		expect(model.reversalValue).toBe('30.50')
	})

	it('assertReversible accepts a successful deposit', () => {
		const model = TransactionModel.fromEntity(buildTransaction())
		expect(() =>
			model.assertReversible(TransactionOperation.Deposited),
		).not.toThrow()
	})

	it('assertReversible rejects wrong operation', () => {
		const model = TransactionModel.fromEntity(buildTransaction())
		expect(() =>
			model.assertReversible(TransactionOperation.TransferSent),
		).toThrow(TransactionDomainError)
	})

	it('assertReversible rejects non-success status', () => {
		const model = TransactionModel.fromEntity(
			buildTransaction({ status: TransactionStatus.Pending }),
		)
		expect(() =>
			model.assertReversible(TransactionOperation.Deposited),
		).toThrow(TransactionDomainError)
	})

	it('assertReversible requires relatedTransactionId for transfer_sent', () => {
		const model = TransactionModel.fromEntity(
			buildTransaction({
				operation: TransactionOperation.TransferSent,
				relatedTransactionId: null,
			}),
		)
		expect(() =>
			model.assertReversible(TransactionOperation.TransferSent),
		).toThrow(TransactionDomainError)
	})

	it('assertDistinctWallets rejects the same wallet', () => {
		expect(() =>
			TransactionModel.assertDistinctWallets('wallet-1', 'wallet-1'),
		).toThrow(TransactionDomainError)
	})

	it('assertDistinctWallets accepts different wallets', () => {
		expect(() =>
			TransactionModel.assertDistinctWallets('wallet-1', 'wallet-2'),
		).not.toThrow()
	})
})
