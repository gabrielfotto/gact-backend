import { Transform } from 'class-transformer'
import {
	IsInt,
	IsOptional,
	IsUUID,
	Matches,
	Max,
	Min,
	Validate,
	ValidationArguments,
	ValidatorConstraint,
	ValidatorConstraintInterface,
} from 'class-validator'

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

@ValidatorConstraint({ name: 'transactionDateRange', async: false })
export class TransactionDateRangeConstraint
	implements ValidatorConstraintInterface
{
	validate(to: string | undefined, args: ValidationArguments): boolean {
		const { from } = args.object as GetTransactionsQueryDto
		if (!from || !to) {
			return true
		}
		return from <= to
	}

	defaultMessage(): string {
		return 'from deve ser anterior ou igual a to'
	}
}

export class GetTransactionsQueryDto {
	@IsOptional()
	@Transform(({ value }) => {
		if (value === undefined || value === null || value === '') return 20
		return Number(value)
	})
	@IsInt({ message: 'limit deve ser um número inteiro' })
	@Min(1, { message: 'limit deve ser no mínimo 1' })
	@Max(100, { message: 'limit deve ser no máximo 100' })
	limit = 20

	@IsOptional()
	@IsUUID('all', { message: 'cursor deve ser um UUID válido' })
	cursor?: string

	/** Inclusive lower bound on created_at (YYYY-MM-DD, UTC day). */
	@IsOptional()
	@Matches(DATE_ONLY, { message: 'from deve estar no formato YYYY-MM-DD' })
	from?: string

	/** Inclusive upper bound on created_at (YYYY-MM-DD, UTC day). */
	@IsOptional()
	@Matches(DATE_ONLY, { message: 'to deve estar no formato YYYY-MM-DD' })
	@Validate(TransactionDateRangeConstraint)
	to?: string
}
