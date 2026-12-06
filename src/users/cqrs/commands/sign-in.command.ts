import { Inject, Logger, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import {
	PasswordHasher,
	TokenService,
	type TokenPair,
} from '@nestjs/authentication'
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
import { SignInDto } from '../../dtos/sign-in.dto.js'
import {
	createChallengeId,
	emailTwoFactorChallengeKey,
	type EmailTwoFactorCacheEntry,
} from '../../email-two-factor.cache.js'
import { generateNumericPin, hashPin } from '../../password-reset.cache.js'
import { UserRepository } from '../../users.repository.js'

export class SignInCommand {
	constructor(public readonly data: SignInDto) {}
}

export type EmailTwoFactorChallengeResult = {
	twoFactorRequired: true
	challengeId: string
	expiresIn: number
}

export type SignInResult = TokenPair | EmailTwoFactorChallengeResult

@CommandHandler(SignInCommand)
export class SignInHandler implements ICommandHandler<
	SignInCommand,
	SignInResult
> {
	private readonly logger = new Logger('Autenticação')

	constructor(
		private readonly users: UserRepository,
		private readonly passwordHasher: PasswordHasher,
		private readonly tokens: TokenService,
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		@Inject(EMAIL_PROVIDER_PORT)
		private readonly email: EmailProviderPort,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(command: SignInCommand): Promise<SignInResult> {
		const { email, password } = command.data
		this.logger.log('Tentativa de autenticação', { email })

		const found = await this.users.findByEmailWithPasswordHash(email)

		const valid = await this.passwordHasher.verify(
			password,
			found?.passwordHash,
		)
		if (!valid || !found) {
			this.logger.warn('Autenticação falhou', { email })
			throw new UnauthorizedException('E-mail ou senha inválidos')
		}

		if (this.passwordHasher.needsRehash(found.passwordHash)) {
			this.logger.log('Regenerando hash da senha', { userId: found.id })
			await this.users.updatePasswordHashById(
				found.id,
				await this.passwordHasher.hash(password),
			)
		}

		if (found.emailTwoFactorEnabled) {
			return this.startChallenge(found.id, found.email)
		}

		const tokens = await this.tokens.issue(found.id, { method: 'password' })
		this.logger.log('Autenticação bem-sucedida', { userId: found.id, email })
		return tokens
	}

	private async startChallenge(
		userId: string,
		email: string,
	): Promise<EmailTwoFactorChallengeResult> {
		const pinLength = this.config.get('EMAIL_2FA_PIN_LENGTH', { infer: true })
		const ttlMs = this.config.get('EMAIL_2FA_PIN_TTL_MS', { infer: true })
		const challengeId = createChallengeId()
		const pin = generateNumericPin(pinLength)
		const key = emailTwoFactorChallengeKey(challengeId)
		const entry: EmailTwoFactorCacheEntry = {
			userId,
			pinHash: hashPin(pin),
			attempts: 0,
			expiresAt: Date.now() + ttlMs,
		}

		await this.cache.set(key, entry, ttlMs)
		try {
			await sendVerificationCode(this.email, email, pin, ttlMs)
		} catch (error) {
			await this.cache.del(key)
			throw error
		}

		this.logger.log('Desafio de verificação em duas etapas por e-mail enviado', { userId, email })
		return {
			twoFactorRequired: true,
			challengeId,
			expiresIn: Math.floor(ttlMs / 1000),
		}
	}
}

export async function sendVerificationCode(
	email: EmailProviderPort,
	to: string,
	pin: string,
	ttlMs: number,
): Promise<void> {
	const expiresInMinutes = Math.max(1, Math.floor(ttlMs / 60_000))
	await email.send({
		to,
		subject: 'Código de verificação',
		text: `Seu código de verificação é ${pin}. Ele expira em ${expiresInMinutes} minutos.`,
		html: `<p>Seu código de verificação é <strong>${pin}</strong>.</p><p>Ele expira em ${expiresInMinutes} minutos.</p>`,
	})
}
