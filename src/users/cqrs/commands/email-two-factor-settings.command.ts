import {
	ConflictException,
	Inject,
	Logger,
	UnauthorizedException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PasswordHasher } from '@nestjs/authentication'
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
import {
	ConfirmEmailTwoFactorDto,
	ConfirmPasswordDto,
} from '../../dtos/email-two-factor.dto.js'
import {
	applyPinAttempt,
	emailTwoFactorDisableKey,
	emailTwoFactorEnableKey,
	type EmailTwoFactorCacheEntry,
} from '../../email-two-factor.cache.js'
import { generateNumericPin, hashPin } from '../../password-reset.cache.js'
import { UserRepository } from '../../users.repository.js'
import { sendVerificationCode } from './sign-in.command.js'

export class EnableEmailTwoFactorCommand {
	constructor(
		public readonly userId: string,
		public readonly data: ConfirmPasswordDto,
	) {}
}

export class ConfirmEnableEmailTwoFactorCommand {
	constructor(
		public readonly userId: string,
		public readonly data: ConfirmEmailTwoFactorDto,
	) {}
}

export class DisableEmailTwoFactorCommand {
	constructor(
		public readonly userId: string,
		public readonly data: ConfirmPasswordDto,
	) {}
}

export class ConfirmDisableEmailTwoFactorCommand {
	constructor(
		public readonly userId: string,
		public readonly data: ConfirmEmailTwoFactorDto,
	) {}
}

export type EmailTwoFactorMessage = {
	message: string
}

@CommandHandler(EnableEmailTwoFactorCommand)
export class EnableEmailTwoFactorHandler implements ICommandHandler<
	EnableEmailTwoFactorCommand,
	EmailTwoFactorMessage
> {
	private readonly logger = new Logger('Ativação de verificação em duas etapas')

	constructor(
		private readonly users: UserRepository,
		private readonly passwordHasher: PasswordHasher,
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		@Inject(EMAIL_PROVIDER_PORT)
		private readonly email: EmailProviderPort,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(
		command: EnableEmailTwoFactorCommand,
	): Promise<EmailTwoFactorMessage> {
		const user = await requirePassword(
			command.userId,
			command.data.password,
			this.users,
			this.passwordHasher,
		)
		if (user.emailTwoFactorEnabled) {
			throw new ConflictException('A verificação em duas etapas já está ativa')
		}

		await storeActionPin({
			cache: this.cache,
			email: this.email,
			config: this.config,
			userId: user.id,
			to: user.email,
			key: emailTwoFactorEnableKey(user.id),
		})
		this.logger.log('Código para ativar verificação em duas etapas por e-mail enviado', { userId: user.id })
		return { message: 'Código enviado para o e-mail da conta.' }
	}
}

@CommandHandler(ConfirmEnableEmailTwoFactorCommand)
export class ConfirmEnableEmailTwoFactorHandler implements ICommandHandler<
	ConfirmEnableEmailTwoFactorCommand,
	void
> {
	constructor(
		private readonly users: UserRepository,
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(command: ConfirmEnableEmailTwoFactorCommand): Promise<void> {
		await acceptActionPin({
			cache: this.cache,
			config: this.config,
			key: emailTwoFactorEnableKey(command.userId),
			pin: command.data.pin,
		})
		await this.users.setEmailTwoFactorEnabled(command.userId, true)
	}
}

@CommandHandler(DisableEmailTwoFactorCommand)
export class DisableEmailTwoFactorHandler implements ICommandHandler<
	DisableEmailTwoFactorCommand,
	EmailTwoFactorMessage
> {
	private readonly logger = new Logger('Desativação de verificação em duas etapas')

	constructor(
		private readonly users: UserRepository,
		private readonly passwordHasher: PasswordHasher,
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		@Inject(EMAIL_PROVIDER_PORT)
		private readonly email: EmailProviderPort,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(
		command: DisableEmailTwoFactorCommand,
	): Promise<EmailTwoFactorMessage> {
		const user = await requirePassword(
			command.userId,
			command.data.password,
			this.users,
			this.passwordHasher,
		)
		if (!user.emailTwoFactorEnabled) {
			throw new ConflictException(
				'A verificação em duas etapas já está desativada',
			)
		}

		await storeActionPin({
			cache: this.cache,
			email: this.email,
			config: this.config,
			userId: user.id,
			to: user.email,
			key: emailTwoFactorDisableKey(user.id),
		})
		this.logger.log('Código para desativar verificação em duas etapas por e-mail enviado', { userId: user.id })
		return { message: 'Código enviado para o e-mail da conta.' }
	}
}

@CommandHandler(ConfirmDisableEmailTwoFactorCommand)
export class ConfirmDisableEmailTwoFactorHandler implements ICommandHandler<
	ConfirmDisableEmailTwoFactorCommand,
	void
> {
	constructor(
		private readonly users: UserRepository,
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(command: ConfirmDisableEmailTwoFactorCommand): Promise<void> {
		await acceptActionPin({
			cache: this.cache,
			config: this.config,
			key: emailTwoFactorDisableKey(command.userId),
			pin: command.data.pin,
		})
		await this.users.setEmailTwoFactorEnabled(command.userId, false)
	}
}

async function requirePassword(
	userId: string,
	password: string,
	users: UserRepository,
	passwordHasher: PasswordHasher,
) {
	const user = await users.findByIdWithPasswordHash(userId)
	const valid = await passwordHasher.verify(password, user?.passwordHash)
	if (!valid || !user) {
		throw new UnauthorizedException('Senha inválida')
	}
	return user
}

async function storeActionPin(input: {
	cache: CacheProviderPort
	email: EmailProviderPort
	config: ConfigService<EnvironmentVariables, true>
	userId: string
	to: string
	key: string
}) {
	const pinLength = input.config.get('EMAIL_2FA_PIN_LENGTH', { infer: true })
	const ttlMs = input.config.get('EMAIL_2FA_PIN_TTL_MS', { infer: true })
	const pin = generateNumericPin(pinLength)
	const entry: EmailTwoFactorCacheEntry = {
		userId: input.userId,
		pinHash: hashPin(pin),
		attempts: 0,
		expiresAt: Date.now() + ttlMs,
	}
	await input.cache.set(input.key, entry, ttlMs)
	try {
		await sendVerificationCode(input.email, input.to, pin, ttlMs)
	} catch (error) {
		await input.cache.del(input.key)
		throw error
	}
}

async function acceptActionPin(input: {
	cache: CacheProviderPort
	config: ConfigService<EnvironmentVariables, true>
	key: string
	pin: string
}) {
	const entry = await input.cache.get<EmailTwoFactorCacheEntry>(input.key)
	const maxAttempts = input.config.get('EMAIL_2FA_MAX_ATTEMPTS', {
		infer: true,
	})
	const accepted = await applyPinAttempt(
		input.cache,
		input.key,
		entry,
		input.pin,
		maxAttempts,
	)
	if (!accepted) {
		throw new UnauthorizedException('Código inválido ou expirado')
	}
}
