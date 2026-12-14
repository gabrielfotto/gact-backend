import { describe, expect, it } from 'vitest'
import {
	Transaction,
	TransactionOperation,
	TransactionStatus,
} from '../transactions.entity.js'
import {
	TransactionDomainError,
	TransactionDomain,
} from '../transactions.domain.js'

function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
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

describe('TransactionDomain', () => {
	it('belongsToWallet compara a carteira dona', () => {
		const domain = TransactionDomain.fromEntity(buildTransaction())
		expect(domain.belongsToWallet('wallet-1')).toBe(true)
		expect(domain.belongsToWallet('wallet-2')).toBe(false)
	})

	it('reversalValue formata o valor absoluto original', () => {
		const domain = TransactionDomain.fromEntity(buildTransaction())
		expect(domain.reversalValue).toBe('30.50')
	})

	it('assertReversible aceita depósito com success', () => {
		const domain = TransactionDomain.fromEntity(buildTransaction())
		expect(() =>
			domain.assertReversible(TransactionOperation.Deposited),
		).not.toThrow()
	})

	it('assertReversible rejeita operação incorreta', () => {
		const domain = TransactionDomain.fromEntity(buildTransaction())
		expect(() =>
			domain.assertReversible(TransactionOperation.TransferSent),
		).toThrow(TransactionDomainError)
	})

	it('assertReversible rejeita status diferente de success', () => {
		const domain = TransactionDomain.fromEntity(
			buildTransaction({ status: TransactionStatus.Pending }),
		)
		expect(() =>
			domain.assertReversible(TransactionOperation.Deposited),
		).toThrow(TransactionDomainError)
	})

	it('assertReversible exige relatedTransactionId para transfer_sent', () => {
		const domain = TransactionDomain.fromEntity(
			buildTransaction({
				operation: TransactionOperation.TransferSent,
				relatedTransactionId: null,
			}),
		)
		expect(() =>
			domain.assertReversible(TransactionOperation.TransferSent),
		).toThrow(TransactionDomainError)
	})

	it('assertReversible exige relatedTransactionId para transfer_received', () => {
		const domain = TransactionDomain.fromEntity(
			buildTransaction({
				operation: TransactionOperation.TransferReceived,
				relatedTransactionId: null,
			}),
		)
		expect(() =>
			domain.assertReversible(TransactionOperation.TransferReceived),
		).toThrow(TransactionDomainError)
	})

	it('assertReversible aceita transfer_received com relatedTransactionId', () => {
		const domain = TransactionDomain.fromEntity(
			buildTransaction({
				operation: TransactionOperation.TransferReceived,
				relatedTransactionId: 'pair-1',
			}),
		)
		expect(() =>
			domain.assertReversible(TransactionOperation.TransferReceived),
		).not.toThrow()
	})

	it('assertDistinctWallets rejeita a mesma carteira', () => {
		expect(() =>
			TransactionDomain.assertDistinctWallets('wallet-1', 'wallet-1'),
		).toThrow(TransactionDomainError)
	})

	it('assertDistinctWallets aceita carteiras diferentes', () => {
		expect(() =>
			TransactionDomain.assertDistinctWallets('wallet-1', 'wallet-2'),
		).not.toThrow()
	})
})
