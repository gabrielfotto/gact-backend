import { Transform } from 'class-transformer'
import {
	IsEnum,
	IsNotEmpty,
	IsString,
	IsUUID,
	Matches,
	ValidateIf,
} from 'class-validator'

/** Ações que o cliente pode solicitar. `transfer_received` é só do sistema. */
export enum CreateTransactionOperation {
	Deposit = 'deposit',
	ReverseDeposit = 'reverse_deposit',
	Transfer = 'transfer',
	ReverseTransfer = 'reverse_transfer',
}

/** Positive amount with up to 2 decimal places (rejects 0 / 0.00). */
const POSITIVE_DECIMAL =
	/^(?:0\.(?:0[1-9]|[1-9]\d?)|[1-9]\d*(?:\.\d{1,2})?)$/

export class CreateTransactionDto {
	@IsEnum(CreateTransactionOperation, {
		message:
			'operation deve ser deposit, reverse_deposit, transfer ou reverse_transfer',
	})
	operation!: CreateTransactionOperation

	@ValidateIf(
		(dto: CreateTransactionDto) =>
			dto.operation === CreateTransactionOperation.Deposit ||
			dto.operation === CreateTransactionOperation.Transfer,
	)
	@Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
	@IsString({ message: 'value deve ser uma string' })
	@IsNotEmpty({ message: 'value é obrigatório' })
	@Matches(POSITIVE_DECIMAL, {
		message:
			'value deve ser um valor positivo com no máximo 2 casas decimais',
	})
	value?: string

	@ValidateIf(
		(dto: CreateTransactionDto) =>
			dto.operation === CreateTransactionOperation.Transfer,
	)
	@Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
	@IsString({ message: 'destinationAddressId deve ser uma string' })
	@IsNotEmpty({ message: 'destinationAddressId é obrigatório para transfer' })
	destinationAddressId?: string

	@ValidateIf(
		(dto: CreateTransactionDto) =>
			dto.operation === CreateTransactionOperation.ReverseDeposit ||
			dto.operation === CreateTransactionOperation.ReverseTransfer,
	)
	@IsUUID('all', {
		message: 'originalTransactionId deve ser um UUID válido',
	})
	originalTransactionId?: string
}
