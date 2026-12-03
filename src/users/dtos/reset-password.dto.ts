import { Transform } from 'class-transformer'
import {
	IsEmail,
	IsString,
	Length,
	Matches,
	MinLength,
} from 'class-validator'
import { PASSWORD_MESSAGE, PASSWORD_PATTERN } from './password.constraints.js'

export class ResetPasswordDto {
	@Transform(({ value }) =>
		typeof value === 'string' ? value.trim().toLowerCase() : value,
	)
	@IsEmail({}, { message: 'email deve ser um e-mail válido' })
	email!: string

	@IsString({ message: 'pin deve ser uma string' })
	@Length(6, 6, { message: 'pin deve ter exatamente 6 dígitos' })
	@Matches(/^\d+$/, { message: 'pin deve conter apenas dígitos' })
	pin!: string

	@IsString({ message: 'password deve ser uma string' })
	@MinLength(12, { message: 'password deve ter no mínimo 12 caracteres' })
	@Matches(PASSWORD_PATTERN, {
		message: PASSWORD_MESSAGE,
	})
	password!: string
}
