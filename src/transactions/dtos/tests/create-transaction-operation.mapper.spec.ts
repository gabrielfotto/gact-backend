import { describe, expect, it } from 'vitest'
import { TransactionOperation } from '../../transactions.entity.js'
import { CreateTransactionOperation } from '../create-transaction.dto.js'
import { toLedgerOperation } from '../create-transaction-operation.mapper.js'

describe('toLedgerOperation', () => {
	it('mapeia ações da API para eventos do ledger', () => {
		expect(toLedgerOperation(CreateTransactionOperation.Deposit)).toBe(
			TransactionOperation.Deposited,
		)
		expect(toLedgerOperation(CreateTransactionOperation.ReverseDeposit)).toBe(
			TransactionOperation.DepositReversed,
		)
		expect(toLedgerOperation(CreateTransactionOperation.Transfer)).toBe(
			TransactionOperation.TransferSent,
		)
		expect(toLedgerOperation(CreateTransactionOperation.ReverseTransfer)).toBe(
			TransactionOperation.TransferReversed,
		)
	})
})
