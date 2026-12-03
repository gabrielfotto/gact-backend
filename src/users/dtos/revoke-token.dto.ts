import { IsNotEmpty, IsString } from 'class-validator'

export class RevokeTokenDto {
	@IsString({ message: 'refreshToken deve ser uma string' })
	@IsNotEmpty({ message: 'refreshToken é obrigatório' })
	refreshToken!: string
}
