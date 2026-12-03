import { ConflictException, Logger } from '@nestjs/common'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { InjectRepository } from '@nestjs/typeorm'
import { PasswordHasher } from '@nestjs/authentication'
import { QueryFailedError, type Repository } from 'typeorm'
import { CreateUserDto } from '../../dtos/create-user.dto.js'
import { UserResponseDto } from '../../dtos/user-response.dto.js'
import { User } from '../../users.entity.js'

export class CreateUserCommand {
	constructor(public readonly data: CreateUserDto) {}
}

@CommandHandler(CreateUserCommand)
export class CreateUserHandler implements ICommandHandler<
	CreateUserCommand,
	UserResponseDto
> {
	private readonly logger = new Logger(CreateUserHandler.name)

	constructor(
		@InjectRepository(User)
		private readonly users: Repository<User>,
		private readonly passwordHasher: PasswordHasher,
	) {}

	async execute(command: CreateUserCommand): Promise<UserResponseDto> {
		const { name, email, password } = command.data
		this.logger.log('Creating user', { email })

		const passwordHash = await this.passwordHasher.hash(password)

		try {
			const user = await this.users.save(
				this.users.create({ name, email, passwordHash }),
			)
			this.logger.log('User created', { userId: user.id, email: user.email })
			return {
				id: user.id,
				name: user.name,
				email: user.email,
				createdAt: user.createdAt,
			}
		} catch (error) {
			if (
				error instanceof QueryFailedError &&
				(error.driverError as { code?: string } | undefined)?.code === '23505'
			) {
				this.logger.warn('User creation conflict', { email })
				throw new ConflictException('Email already registered')
			}
			throw error
		}
	}
}
