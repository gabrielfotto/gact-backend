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
	private readonly logger = new Logger('Revogação de token')

	constructor(private readonly tokens: TokenService) {}

	async execute(command: RevokeTokenCommand): Promise<void> {
		if (!command.refreshToken) {
			return
		}
		this.logger.log('Revogando token de atualização')
		await this.tokens.revoke(command.refreshToken)
		this.logger.log('Revogação de token de atualização solicitada')
	}
}
