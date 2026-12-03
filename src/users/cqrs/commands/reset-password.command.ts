import { Inject, Logger, UnauthorizedException } from '@nestjs/common'
import { CACHE_MANAGER } from '@nestjs/cache-manager'
import { ConfigService } from '@nestjs/config'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { InjectRepository } from '@nestjs/typeorm'
import { PasswordHasher } from '@nestjs/authentication'
import type { Cache } from 'cache-manager'
import { type Repository } from 'typeorm'
import type { EnvironmentVariables } from '../../../env.validation.js'
import { ResetPasswordDto } from '../../dtos/reset-password.dto.js'
import {
	passwordResetCacheKey,
	verifyPin,
	type PasswordResetCacheEntry,
} from '../../password-reset.cache.js'
import { User } from '../../users.entity.js'

export class ResetPasswordCommand {
	constructor(public readonly data: ResetPasswordDto) {}
}

@CommandHandler(ResetPasswordCommand)
export class ResetPasswordHandler implements ICommandHandler<
	ResetPasswordCommand,
	void
> {
	private readonly logger = new Logger(ResetPasswordHandler.name)

	constructor(
		@InjectRepository(User)
		private readonly users: Repository<User>,
		@Inject(CACHE_MANAGER)
		private readonly cache: Cache,
		private readonly passwordHasher: PasswordHasher,
		private readonly config: ConfigService<EnvironmentVariables, true>,
	) {}

	async execute(command: ResetPasswordCommand): Promise<void> {
		const { email, pin, password } = command.data
		this.logger.log('Password reset attempt', { email })

		const key = passwordResetCacheKey(email)
		const entry = await this.cache.get<PasswordResetCacheEntry>(key)

		if (!entry) {
			this.logger.warn('Password reset rejected; missing or expired code', {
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
				this.logger.warn('Password reset rejected; max attempts reached', {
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
				this.logger.warn('Password reset rejected; invalid code', {
					email,
					attempts,
				})
			}
			throw new UnauthorizedException('Código inválido ou expirado')
		}

		const passwordHash = await this.passwordHasher.hash(password)
		const result = await this.users.update({ email }, { passwordHash })
		await this.cache.del(key)

		if (!result.affected) {
			this.logger.warn('Password reset rejected; user not found', { email })
			throw new UnauthorizedException('Código inválido ou expirado')
		}

		this.logger.log('Password reset succeeded', { email })
	}
}
