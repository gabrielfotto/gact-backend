import { Logger, UnauthorizedException } from '@nestjs/common'
import {
	RefreshTokenError,
	TokenService,
	type TokenPair,
} from '@nestjs/authentication'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'

export class RefreshTokenCommand {
	constructor(public readonly refreshToken: string) {}
}

@CommandHandler(RefreshTokenCommand)
export class RefreshTokenHandler implements ICommandHandler<
	RefreshTokenCommand,
	TokenPair
> {
	private readonly logger = new Logger('Renovação de token')

	constructor(private readonly tokens: TokenService) {}

	async execute(command: RefreshTokenCommand): Promise<TokenPair> {
		this.logger.log('Renovando token de acesso')
		try {
			const tokens = await this.tokens.refresh(command.refreshToken)
			this.logger.log('Token de acesso renovado')
			return tokens
		} catch (error) {
			if (error instanceof RefreshTokenError) {
				this.logger.warn('Token de atualização rejeitado')
				throw new UnauthorizedException('Refresh token inválido ou expirado')
			}
			throw error
		}
	}
}
