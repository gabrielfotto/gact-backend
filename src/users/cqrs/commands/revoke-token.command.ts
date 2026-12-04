import { Logger } from '@nestjs/common'
import { TokenService } from '@nestjs/authentication'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { RevokeTokenDto } from '../../dtos/revoke-token.dto.js'

export class RevokeTokenCommand {
	constructor(public readonly data: RevokeTokenDto) {}
}

@CommandHandler(RevokeTokenCommand)
export class RevokeTokenHandler implements ICommandHandler<
	RevokeTokenCommand,
	void
> {
	private readonly logger = new Logger(RevokeTokenHandler.name)

	constructor(private readonly tokens: TokenService) {}

	async execute(command: RevokeTokenCommand): Promise<void> {
		this.logger.log('Revoking refresh token')
		await this.tokens.revoke(command.data.refreshToken)
		this.logger.log('Refresh token revoke requested')
	}
}
