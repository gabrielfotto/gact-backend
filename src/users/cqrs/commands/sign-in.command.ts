import { Logger, UnauthorizedException } from '@nestjs/common'
import {
	PasswordHasher,
	TokenService,
	type TokenPair,
} from '@nestjs/authentication'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { InjectRepository } from '@nestjs/typeorm'
import { type Repository } from 'typeorm'
import { SignInDto } from '../../dtos/sign-in.dto.js'
import { User } from '../../users.entity.js'

export class SignInCommand {
	constructor(public readonly data: SignInDto) {}
}

@CommandHandler(SignInCommand)
export class SignInHandler implements ICommandHandler<SignInCommand, TokenPair> {
	private readonly logger = new Logger(SignInHandler.name)

	constructor(
		@InjectRepository(User)
		private readonly users: Repository<User>,
		private readonly passwordHasher: PasswordHasher,
		private readonly tokens: TokenService,
	) {}

	async execute(command: SignInCommand): Promise<TokenPair> {
		const { email, password } = command.data
		this.logger.log('Sign-in attempt', { email })

		const found = await this.users.findOne({
			where: { email },
			select: {
				id: true,
				name: true,
				email: true,
				passwordHash: true,
				createdAt: true,
				updatedAt: true,
			},
		})

		const valid = await this.passwordHasher.verify(
			password,
			found?.passwordHash,
		)
		if (!valid || !found) {
			this.logger.warn('Sign-in failed', { email })
			throw new UnauthorizedException('Invalid email or password')
		}

		if (this.passwordHasher.needsRehash(found.passwordHash)) {
			this.logger.log('Rehashing password', { userId: found.id })
			await this.users.update(
				{ id: found.id },
				{ passwordHash: await this.passwordHasher.hash(password) },
			)
		}

		const tokens = await this.tokens.issue(found.id, { method: 'password' })
		this.logger.log('Sign-in succeeded', { userId: found.id, email })
		return tokens
	}
}
