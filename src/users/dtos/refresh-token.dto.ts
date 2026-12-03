import { IsNotEmpty, IsString } from 'class-validator'

export class RefreshTokenDto {
	@IsString({ message: 'refreshToken deve ser uma string' })
	@IsNotEmpty({ message: 'refreshToken é obrigatório' })
	refreshToken!: string
}
