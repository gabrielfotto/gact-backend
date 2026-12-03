import { Transform } from 'class-transformer'
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator'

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
}
