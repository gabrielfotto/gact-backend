import { Logger, UnauthorizedException } from '@nestjs/common'
import {
	RefreshTokenError,
	TokenService,
	type TokenPair,
} from '@nestjs/authentication'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { RefreshTokenDto } from '../../dtos/refresh-token.dto.js'

export class RefreshTokenCommand {
	constructor(public readonly data: RefreshTokenDto) {}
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
			const tokens = await this.tokens.refresh(command.data.refreshToken)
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
