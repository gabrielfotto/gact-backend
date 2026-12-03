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
	@IsString()
	@IsNotEmpty()
	@MaxLength(120)
	name!: string

	@Transform(({ value }) =>
		typeof value === 'string' ? value.trim().toLowerCase() : value,
	)
	@IsEmail()
	email!: string

	@IsString()
	@MinLength(12)
	@Matches(PASSWORD_PATTERN, {
		message: PASSWORD_MESSAGE,
	})
	password!: string
}
