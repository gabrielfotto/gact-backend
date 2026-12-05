import { Logger } from '@nestjs/common'
import { TokenService } from '@nestjs/authentication'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'

export class RevokeTokenCommand {
	constructor(public readonly refreshToken: string | undefined) {}
}

@CommandHandler(RevokeTokenCommand)
export class RevokeTokenHandler implements ICommandHandler<
	RevokeTokenCommand,
	void
> {
	private readonly logger = new Logger(RevokeTokenHandler.name)

	constructor(private readonly tokens: TokenService) {}

	async execute(command: RevokeTokenCommand): Promise<void> {
		if (!command.refreshToken) {
			return
		}
		this.logger.log('Revoking refresh token')
		await this.tokens.revoke(command.refreshToken)
		this.logger.log('Refresh token revoke requested')
	}
}
