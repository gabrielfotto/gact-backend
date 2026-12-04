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
	it('belongsToWallet compara a carteira dona', () => {
		const model = TransactionModel.fromEntity(buildTransaction())
		expect(model.belongsToWallet('wallet-1')).toBe(true)
		expect(model.belongsToWallet('wallet-2')).toBe(false)
	})

	it('reversalValue formata o valor absoluto original', () => {
		const model = TransactionModel.fromEntity(buildTransaction())
		expect(model.reversalValue).toBe('30.50')
	})

	it('assertReversible aceita depósito com success', () => {
		const model = TransactionModel.fromEntity(buildTransaction())
		expect(() =>
			model.assertReversible(TransactionOperation.Deposited),
		).not.toThrow()
	})

	it('assertReversible rejeita operação incorreta', () => {
		const model = TransactionModel.fromEntity(buildTransaction())
		expect(() =>
			model.assertReversible(TransactionOperation.TransferSent),
		).toThrow(TransactionDomainError)
	})

	it('assertReversible rejeita status diferente de success', () => {
		const model = TransactionModel.fromEntity(
			buildTransaction({ status: TransactionStatus.Pending }),
		)
		expect(() =>
			model.assertReversible(TransactionOperation.Deposited),
		).toThrow(TransactionDomainError)
	})

	it('assertReversible exige relatedTransactionId para transfer_sent', () => {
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

	it('assertDistinctWallets rejeita a mesma carteira', () => {
		expect(() =>
			TransactionModel.assertDistinctWallets('wallet-1', 'wallet-1'),
		).toThrow(TransactionDomainError)
	})

	it('assertDistinctWallets aceita carteiras diferentes', () => {
		expect(() =>
			TransactionModel.assertDistinctWallets('wallet-1', 'wallet-2'),
		).not.toThrow()
	})
})
