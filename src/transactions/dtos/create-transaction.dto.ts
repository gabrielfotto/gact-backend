import { Transform } from 'class-transformer'
import {
	IsEnum,
	IsNotEmpty,
	IsString,
	IsUUID,
	Matches,
	ValidateIf,
} from 'class-validator'

/** Operations the client may request. `transfer_received` is system-only. */
export enum CreateTransactionOperation {
	Deposit = 'deposit',
	DepositReversal = 'deposit_reversal',
	TransferSent = 'transfer_sent',
	TransferReversal = 'transfer_reversal',
}

/** Positive amount with up to 2 decimal places (rejects 0 / 0.00). */
const POSITIVE_DECIMAL =
	/^(?:0\.(?:0[1-9]|[1-9]\d?)|[1-9]\d*(?:\.\d{1,2})?)$/

export class CreateTransactionDto {
	@IsEnum(CreateTransactionOperation, {
		message:
			'operation deve ser deposit, deposit_reversal, transfer_sent ou transfer_reversal',
	})
	operation!: CreateTransactionOperation

	@Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
	@IsString({ message: 'value deve ser uma string' })
	@IsNotEmpty({ message: 'value é obrigatório' })
	@Matches(POSITIVE_DECIMAL, {
		message:
			'value deve ser um valor positivo com no máximo 2 casas decimais',
	})
	value!: string

	@ValidateIf(
		(dto: CreateTransactionDto) =>
			dto.operation === CreateTransactionOperation.TransferSent,
	)
	@Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
	@IsString({ message: 'destinationAddressId deve ser uma string' })
	@IsNotEmpty({ message: 'destinationAddressId é obrigatório para transfer_sent' })
	destinationAddressId?: string

	@ValidateIf(
		(dto: CreateTransactionDto) =>
			dto.operation === CreateTransactionOperation.DepositReversal ||
			dto.operation === CreateTransactionOperation.TransferReversal,
	)
	@IsUUID('all', {
		message: 'originalTransactionId deve ser um UUID válido',
	})
	originalTransactionId?: string
}
