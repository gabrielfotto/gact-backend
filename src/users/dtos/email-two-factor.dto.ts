import { IsString, Length, Matches, MinLength } from 'class-validator'

export class VerifyEmailTwoFactorDto {
	@IsString({ message: 'challengeId deve ser uma string' })
	@MinLength(20, { message: 'challengeId inválido' })
	challengeId!: string

	@IsString({ message: 'pin deve ser uma string' })
	@Length(6, 6, { message: 'pin deve ter exatamente 6 dígitos' })
	@Matches(/^\d+$/, { message: 'pin deve conter apenas dígitos' })
	pin!: string
}

export class ResendEmailTwoFactorDto {
	@IsString({ message: 'challengeId deve ser uma string' })
	@MinLength(20, { message: 'challengeId inválido' })
	challengeId!: string
}

export class ConfirmPasswordDto {
	@IsString({ message: 'password deve ser uma string' })
	@MinLength(1, { message: 'password é obrigatória' })
	password!: string
}

export class ConfirmEmailTwoFactorDto {
	@IsString({ message: 'pin deve ser uma string' })
	@Length(6, 6, { message: 'pin deve ter exatamente 6 dígitos' })
	@Matches(/^\d+$/, { message: 'pin deve conter apenas dígitos' })
	pin!: string
}
