import { Transform } from 'class-transformer'
import {
	IsEmail,
	IsNotEmpty,
	IsString,
	Matches,
	MaxLength,
	MinLength,
} from 'class-validator'
import { PASSWORD_MESSAGE, PASSWORD_PATTERN } from './password.constraints.js'

export class CreateUserDto {
	@Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
	@IsString({ message: 'name deve ser uma string' })
	@IsNotEmpty({ message: 'name é obrigatório' })
	@MaxLength(120, { message: 'name deve ter no máximo 120 caracteres' })
	name!: string

	@Transform(({ value }) =>
		typeof value === 'string' ? value.trim().toLowerCase() : value,
	)
	@IsEmail({}, { message: 'email deve ser um e-mail válido' })
	email!: string

	@IsString({ message: 'password deve ser uma string' })
	@MinLength(12, { message: 'password deve ter no mínimo 12 caracteres' })
	@Matches(PASSWORD_PATTERN, {
		message: PASSWORD_MESSAGE,
	})
	password!: string
}
