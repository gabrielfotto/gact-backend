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
	@IsEmail()
	email!: string

	@IsString()
	@Length(6, 6)
	@Matches(/^\d+$/, { message: 'pin must contain only digits' })
	pin!: string

	@IsString()
	@MinLength(12)
	@Matches(PASSWORD_PATTERN, {
		message: PASSWORD_MESSAGE,
	})
	password!: string
}
