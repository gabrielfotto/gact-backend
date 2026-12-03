import { TransactionOperation } from '../transactions.entity.js'
import { CreateTransactionOperation } from './create-transaction.dto.js'

/** Mapeia a ação da API para o evento persistido no ledger. */
export function toLedgerOperation(
	action: CreateTransactionOperation,
): TransactionOperation {
	switch (action) {
		case CreateTransactionOperation.Deposit:
			return TransactionOperation.Deposited
		case CreateTransactionOperation.ReverseDeposit:
			return TransactionOperation.DepositReversed
		case CreateTransactionOperation.Transfer:
			return TransactionOperation.TransferSent
		case CreateTransactionOperation.ReverseTransfer:
			return TransactionOperation.TransferReversed
	}
}
