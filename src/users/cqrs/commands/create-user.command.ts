import { ConflictException, Logger } from '@nestjs/common'
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs'
import { InjectDataSource } from '@nestjs/typeorm'
import { PasswordHasher } from '@nestjs/authentication'
import {
	DataSource,
	QueryFailedError,
	type EntityManager,
	type Repository,
} from 'typeorm'
import { generateWalletAddress } from '../../../wallets/wallet-address.js'
import { Wallet } from '../../../wallets/wallets.entity.js'
import { CreateUserDto } from '../../dtos/create-user.dto.js'
import { UserResponseDto } from '../../dtos/user-response.dto.js'
import { User } from '../../users.entity.js'

const MAX_ADDRESS_ATTEMPTS = 5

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
		@InjectDataSource()
		private readonly dataSource: DataSource,
		private readonly passwordHasher: PasswordHasher,
	) {}

	async execute(command: CreateUserCommand): Promise<UserResponseDto> {
		const { name, email, password } = command.data
		this.logger.log('Creating user', { email })

		const passwordHash = await this.passwordHasher.hash(password)

		try {
			const user = await this.dataSource.transaction(manager =>
				this.createUserWithWallet(manager, { name, email, passwordHash }),
			)
			this.logger.log('User and wallet created', {
				userId: user.id,
				email: user.email,
			})
			return {
				id: user.id,
				name: user.name,
				email: user.email,
				createdAt: user.createdAt,
			}
		} catch (error) {
			if (isUniqueViolation(error) && !isAddressUniqueViolation(error)) {
				this.logger.warn('User creation conflict', { email })
				throw new ConflictException('E-mail já cadastrado')
			}
			throw error
		}
	}

	private async createUserWithWallet(
		manager: EntityManager,
		data: { name: string; email: string; passwordHash: string },
	): Promise<User> {
		const users = manager.getRepository(User)
		const wallets = manager.getRepository(Wallet)

		const user = await users.save(
			users.create({
				name: data.name,
				email: data.email,
				passwordHash: data.passwordHash,
			}),
		)

		await this.createWalletWithUniqueAddress(wallets, user.id)

		return user
	}

	private async createWalletWithUniqueAddress(
		wallets: Repository<Wallet>,
		userId: string,
	): Promise<Wallet> {
		for (let attempt = 1; attempt <= MAX_ADDRESS_ATTEMPTS; attempt++) {
			const addressId = generateWalletAddress()
			try {
				return await wallets.save(
					wallets.create({
						userId,
						addressId,
						balance: '0.00',
					}),
				)
			} catch (error) {
				if (isAddressUniqueViolation(error) && attempt < MAX_ADDRESS_ATTEMPTS) {
					this.logger.warn('Wallet address collision; retrying', {
						attempt,
						addressId,
					})
					continue
				}
				throw error
			}
		}

		throw new ConflictException(
			'Não foi possível gerar um endereço único para a carteira',
		)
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
