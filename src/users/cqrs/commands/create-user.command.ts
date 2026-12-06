import { ConflictException, Logger } from '@nestjs/common'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { InjectDataSource } from '@nestjs/typeorm'
import { PasswordHasher } from '@nestjs/authentication'
import { DataSource, QueryFailedError, type EntityManager } from 'typeorm'
import { WalletRepository } from '../../../wallets/wallets.repository.js'
import { CreateUserDto } from '../../dtos/create-user.dto.js'
import { UserResponseDto } from '../../dtos/user-response.dto.js'
import { User } from '../../users.entity.js'
import { UserRepository } from '../../users.repository.js'

export class CreateUserCommand {
	constructor(public readonly data: CreateUserDto) {}
}

@CommandHandler(CreateUserCommand)
export class CreateUserHandler implements ICommandHandler<
	CreateUserCommand,
	UserResponseDto
> {
	private readonly logger = new Logger('Cadastro de usuário')

	constructor(
		@InjectDataSource()
		private readonly dataSource: DataSource,
		private readonly users: UserRepository,
		private readonly wallets: WalletRepository,
		private readonly passwordHasher: PasswordHasher,
	) {}

	async execute(command: CreateUserCommand): Promise<UserResponseDto> {
		const { name, email, password } = command.data
		this.logger.log('Criando usuário', { email })

		const passwordHash = await this.passwordHasher.hash(password)

		try {
			const user = await this.dataSource.transaction(manager =>
				this.createUserWithWallet(manager, { name, email, passwordHash }),
			)
			this.logger.log('Usuário e carteira criados', {
				userId: user.id,
				email: user.email,
			})
			return {
				id: user.id,
				name: user.name,
				email: user.email,
				emailTwoFactorEnabled: false,
				createdAt: user.createdAt,
			}
		} catch (error) {
			if (isUniqueViolation(error) && !isAddressUniqueViolation(error)) {
				this.logger.warn('Conflito na criação de usuário', { email })
				throw new ConflictException('E-mail já cadastrado')
			}
			throw error
		}
	}

	private async createUserWithWallet(
		manager: EntityManager,
		data: { name: string; email: string; passwordHash: string },
	): Promise<User> {
		const user = await this.users.insert(manager, data)
		await this.wallets.createWithUniqueAddress(manager, user.id)
		return user
	}
}

function isUniqueViolation(error: unknown): error is QueryFailedError {
	return (
		error instanceof QueryFailedError &&
		(error.driverError as { code?: string } | undefined)?.code === '23505'
	)
}

function isAddressUniqueViolation(error: unknown): boolean {
	if (!isUniqueViolation(error)) return false
	const driver = error.driverError as {
		constraint?: string
		detail?: string
	}
	const constraint = driver.constraint?.toLowerCase() ?? ''
	const detail = driver.detail?.toLowerCase() ?? ''
	return constraint.includes('address') || detail.includes('(address_id)')
}
