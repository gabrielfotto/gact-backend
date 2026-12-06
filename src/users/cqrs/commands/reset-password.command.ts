import { Inject, Logger, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { PasswordHasher } from '@nestjs/authentication'
import type { EnvironmentVariables } from '../../../env.validation.js'
import {
	CACHE_PROVIDER_PORT,
	type CacheProviderPort,
} from '../../../shared/providers/cache/cache-provider.port.js'
import { ResetPasswordDto } from '../../dtos/reset-password.dto.js'
import {
	passwordResetCacheKey,
	verifyPin,
	type PasswordResetCacheEntry,
} from '../../password-reset.cache.js'
import { UserRepository } from '../../users.repository.js'

export class ResetPasswordCommand {
	constructor(public readonly data: ResetPasswordDto) {}
}

@CommandHandler(ResetPasswordCommand)
export class ResetPasswordHandler implements ICommandHandler<
	ResetPasswordCommand,
	void
> {
	private readonly logger = new Logger('Redefinição de senha')

	constructor(
		private readonly users: UserRepository,
		@Inject(CACHE_PROVIDER_PORT)
		private readonly cache: CacheProviderPort,
		private readonly passwordHasher: PasswordHasher,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(command: ResetPasswordCommand): Promise<void> {
		const { email, pin, password } = command.data
		this.logger.log('Tentativa de redefinição de senha', { email })

		const key = passwordResetCacheKey(email)
		const entry = await this.cache.get<PasswordResetCacheEntry>(key)

		if (!entry) {
			this.logger.warn('Redefinição de senha rejeitada; código ausente ou expirado', {
				email,
			})
			throw new UnauthorizedException('Código inválido ou expirado')
		}

		if (!verifyPin(pin, entry.pinHash)) {
			const maxAttempts = this.config.get('PASSWORD_RESET_MAX_ATTEMPTS', {
				infer: true,
			})
			const attempts = entry.attempts + 1
			if (attempts >= maxAttempts) {
				await this.cache.del(key)
				this.logger.warn('Redefinição de senha rejeitada; limite de tentativas atingido', {
					email,
					attempts,
				})
			} else {
				const ttlMs = this.config.get('PASSWORD_RESET_PIN_TTL_MS', {
					infer: true,
				})
				await this.cache.set(
					key,
					{ ...entry, attempts } satisfies PasswordResetCacheEntry,
					ttlMs,
				)
				this.logger.warn('Redefinição de senha rejeitada; código inválido', {
					email,
					attempts,
				})
			}
			throw new UnauthorizedException('Código inválido ou expirado')
		}

		const passwordHash = await this.passwordHasher.hash(password)
		const affected = await this.users.updatePasswordHashByEmail(
			email,
			passwordHash,
		)
		await this.cache.del(key)

		if (!affected) {
			this.logger.warn('Redefinição de senha rejeitada; usuário não encontrado', { email })
			throw new UnauthorizedException('Código inválido ou expirado')
		}

		this.logger.log('Senha redefinida com sucesso', { email })
	}
}
