import { Inject, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import type { EnvironmentVariables } from '../../../env.validation.js'
import {
	CACHE_PROVIDER_PORT,
	type CacheProviderPort,
} from '../../../shared/providers/cache/cache-provider.port.js'
import {
	EMAIL_PROVIDER_PORT,
	type EmailProviderPort,
} from '../../../shared/providers/email/email-provider.port.js'
import { ResendEmailTwoFactorDto } from '../../dtos/email-two-factor.dto.js'
import {
	emailTwoFactorChallengeKey,
	type EmailTwoFactorCacheEntry,
} from '../../email-two-factor.cache.js'
import { generateNumericPin, hashPin } from '../../password-reset.cache.js'
import { UserRepository } from '../../users.repository.js'
import { sendVerificationCode } from './sign-in.command.js'

export class ResendEmailTwoFactorCommand {
	constructor(public readonly data: ResendEmailTwoFactorDto) {}
}

export type ResendEmailTwoFactorResult = {
	message: string
}

const RESEND_MESSAGE =
	'Se o desafio ainda for válido, um novo código foi enviado.'

@CommandHandler(ResendEmailTwoFactorCommand)
export class ResendEmailTwoFactorHandler implements ICommandHandler<
	ResendEmailTwoFactorCommand,
	ResendEmailTwoFactorResult
> {
	private readonly logger = new Logger('Reenvio de verificação em duas etapas')

	constructor(
		private readonly users: UserRepository,
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		@Inject(EMAIL_PROVIDER_PORT)
		private readonly email: EmailProviderPort,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(
		command: ResendEmailTwoFactorCommand,
	): Promise<ResendEmailTwoFactorResult> {
		const key = emailTwoFactorChallengeKey(command.data.challengeId)
		const entry = await this.cache.get<EmailTwoFactorCacheEntry>(key)
		if (!entry?.userId || entry.expiresAt <= Date.now()) {
			return { message: RESEND_MESSAGE }
		}

		const user = await this.users.findById(entry.userId)
		if (!user) {
			return { message: RESEND_MESSAGE }
		}

		const pinLength = this.config.get('EMAIL_2FA_PIN_LENGTH', { infer: true })
		const pin = generateNumericPin(pinLength)
		const next: EmailTwoFactorCacheEntry = {
			...entry,
			pinHash: hashPin(pin),
			attempts: 0,
		}
		const ttlMs = Math.max(1, entry.expiresAt - Date.now())
		await this.cache.set(key, next, ttlMs)
		try {
			await sendVerificationCode(this.email, user.email, pin, ttlMs)
		} catch (error) {
			await this.cache.del(key)
			throw error
		}

		this.logger.log('Código de verificação em duas etapas por e-mail reenviado', { userId: user.id })
		return { message: RESEND_MESSAGE }
	}
}
