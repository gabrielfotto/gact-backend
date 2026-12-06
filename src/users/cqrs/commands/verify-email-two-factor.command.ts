import { Inject, Logger, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { TokenService, type TokenPair } from '@nestjs/authentication'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import type { EnvironmentVariables } from '../../../env.validation.js'
import {
	CACHE_PROVIDER_PORT,
	type CacheProviderPort,
} from '../../../shared/providers/cache/cache-provider.port.js'
import { VerifyEmailTwoFactorDto } from '../../dtos/email-two-factor.dto.js'
import {
	applyPinAttempt,
	emailTwoFactorChallengeKey,
	type EmailTwoFactorCacheEntry,
} from '../../email-two-factor.cache.js'

export class VerifyEmailTwoFactorCommand {
	constructor(public readonly data: VerifyEmailTwoFactorDto) {}
}

@CommandHandler(VerifyEmailTwoFactorCommand)
export class VerifyEmailTwoFactorHandler implements ICommandHandler<
	VerifyEmailTwoFactorCommand,
	TokenPair
> {
	private readonly logger = new Logger('Confirmação de verificação em duas etapas')

	constructor(
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		private readonly tokens: TokenService,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(command: VerifyEmailTwoFactorCommand): Promise<TokenPair> {
		const { challengeId, pin } = command.data
		const key = emailTwoFactorChallengeKey(challengeId)
		const entry = await this.cache.get<EmailTwoFactorCacheEntry>(key)
		const maxAttempts = this.config.get('EMAIL_2FA_MAX_ATTEMPTS', {
			infer: true,
		})
		const accepted = await applyPinAttempt(
			this.cache,
			key,
			entry,
			pin,
			maxAttempts,
		)

		if (!accepted || !entry?.userId) {
			this.logger.warn('Desafio de verificação em duas etapas por e-mail rejeitado', { challengeId })
			throw new UnauthorizedException('Código inválido ou expirado')
		}

		const tokens = await this.tokens.issue(entry.userId, {
			method: 'password',
			claims: { amr: ['pwd', 'email'] },
		})
		this.logger.log('Autenticação com verificação em duas etapas por e-mail bem-sucedida', {
			userId: entry.userId,
		})
		return tokens
	}
}
