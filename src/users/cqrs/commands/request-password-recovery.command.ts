import { Inject, Logger } from '@nestjs/common'
import { CACHE_MANAGER } from '@nestjs/cache-manager'
import { ConfigService } from '@nestjs/config'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { InjectRepository } from '@nestjs/typeorm'
import type { Cache } from 'cache-manager'
import { type Repository } from 'typeorm'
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
import { User } from '../../users.entity.js'

export class RequestPasswordRecoveryCommand {
	constructor(public readonly data: RequestPasswordRecoveryDto) {}
}

export type RequestPasswordRecoveryResult = {
	message: string
}

@CommandHandler(RequestPasswordRecoveryCommand)
export class RequestPasswordRecoveryHandler
	implements
		ICommandHandler<
			RequestPasswordRecoveryCommand,
			RequestPasswordRecoveryResult
		>
{
	private readonly logger = new Logger(RequestPasswordRecoveryHandler.name)

	constructor(
		@InjectRepository(User)
		private readonly users: Repository<User>,
		@Inject(CACHE_MANAGER)
		private readonly cache: Cache,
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
		this.logger.log('Password recovery requested', { email })

		const user = await this.users.findOne({
			where: { email },
			select: { id: true, email: true },
		})
		if (!user) {
			this.logger.log('Password recovery skipped; user not found', { email })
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

		this.logger.log('Password recovery code sent', {
			userId: user.id,
			email,
		})
		return { message }
	}
}
