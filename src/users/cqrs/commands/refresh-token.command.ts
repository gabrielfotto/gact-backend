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
	private readonly logger = new Logger(RefreshTokenHandler.name)

	constructor(private readonly tokens: TokenService) {}

	async execute(command: RefreshTokenCommand): Promise<TokenPair> {
		this.logger.log('Refreshing access token')
		try {
			const tokens = await this.tokens.refresh(command.refreshToken)
			this.logger.log('Access token refreshed')
			return tokens
		} catch (error) {
			if (error instanceof RefreshTokenError) {
				this.logger.warn('Refresh token rejected')
				throw new UnauthorizedException('Refresh token inválido ou expirado')
			}
			throw error
		}
	}
}
