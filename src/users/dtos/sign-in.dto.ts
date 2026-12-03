import { Transform } from 'class-transformer'
import { IsEmail, IsNotEmpty, IsString } from 'class-validator'

export class SignInDto {
	@Transform(({ value }) =>
		typeof value === 'string' ? value.trim().toLowerCase() : value,
	)
	@IsEmail({}, { message: 'email deve ser um e-mail válido' })
	email!: string

	@IsString({ message: 'password deve ser uma string' })
	@IsNotEmpty({ message: 'password é obrigatório' })
	password!: string
}
