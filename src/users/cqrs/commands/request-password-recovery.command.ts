import { Inject, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import {
	CACHE_PROVIDER_PORT,
	type CacheProviderPort,
} from '../../../shared/providers/cache/cache-provider.port.js'
import {
	EMAIL_PROVIDER_PORT,
	type EmailProviderPort,
} from '../../../shared/providers/email/email-provider.port.js'
import type { EnvironmentVariables } from '../../../env.validation.js'
import { RequestPasswordRecoveryDto } from '../../dtos/request-password-recovery.dto.js'
import {
	generateNumericPin,
	hashPin,
	passwordResetCacheKey,
	type PasswordResetCacheEntry,
} from '../../password-reset.cache.js'
import { UserRepository } from '../../users.repository.js'

export class RequestPasswordRecoveryCommand {
	constructor(public readonly data: RequestPasswordRecoveryDto) {}
}

export type RequestPasswordRecoveryResult = {
	message: string
}

@CommandHandler(RequestPasswordRecoveryCommand)
export class RequestPasswordRecoveryHandler implements ICommandHandler<
	RequestPasswordRecoveryCommand,
	RequestPasswordRecoveryResult
> {
	private readonly logger = new Logger('Recuperação de senha')

	constructor(
		private readonly users: UserRepository,
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		@Inject(EMAIL_PROVIDER_PORT)
		private readonly email: EmailProviderPort,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(
		command: RequestPasswordRecoveryCommand,
	): Promise<RequestPasswordRecoveryResult> {
		const message =
			'Se existir uma conta com este e-mail, um código de recuperação foi enviado.'
		const email = command.data.email
		this.logger.log('Recuperação de senha solicitada', { email })

		const user = await this.users.findByEmail(email)
		if (!user) {
			this.logger.log('Recuperação de senha ignorada; usuário não encontrado', { email })
			return { message }
		}

		const pinLength = this.config.get('PASSWORD_RESET_PIN_LENGTH', {
			infer: true,
		})
		const ttlMs = this.config.get('PASSWORD_RESET_PIN_TTL_MS', { infer: true })
		const pin = generateNumericPin(pinLength)
		const entry: PasswordResetCacheEntry = {
			pinHash: hashPin(pin),
			attempts: 0,
		}

		await this.cache.set(passwordResetCacheKey(email), entry, ttlMs)
		const expiresInMinutes = Math.floor(ttlMs / 60_000)
		await this.email.send({
			to: user.email,
			subject: 'Código de recuperação de senha',
			text: `Seu código de recuperação de senha é ${pin}. Ele expira em ${expiresInMinutes} minutos.`,
			html: `<p>Seu código de recuperação de senha é <strong>${pin}</strong>.</p><p>Ele expira em ${expiresInMinutes} minutos.</p>`,
		})

		this.logger.log('Código de recuperação de senha enviado', {
			userId: user.id,
			email,
		})
		return { message }
	}
}
