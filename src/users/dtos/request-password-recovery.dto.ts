import { Transform } from 'class-transformer'
import { IsEmail } from 'class-validator'

export class RequestPasswordRecoveryDto {
	@Transform(({ value }) =>
		typeof value === 'string' ? value.trim().toLowerCase() : value,
	)
	@IsEmail({}, { message: 'email deve ser um e-mail válido' })
	email!: string
}
