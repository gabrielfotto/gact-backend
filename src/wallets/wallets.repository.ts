import { ConflictException, Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { QueryFailedError, type EntityManager, type Repository } from 'typeorm'
import { generateWalletAddress } from './wallet-address.js'
import { Wallet } from './wallets.entity.js'

const MAX_ADDRESS_ATTEMPTS = 5

@Injectable()
export class WalletRepository {
	private readonly logger = new Logger('Repositório de carteiras')

	constructor(
		@InjectRepository(Wallet)
		private readonly wallets: Repository<Wallet>,
	) {}

	findIdByUserId(userId: string): Promise<Pick<Wallet, 'id'> | null> {
		return this.wallets.findOne({
			where: { userId },
			select: { id: true },
		})
	}

	findOneByUserId(userId: string): Promise<Wallet | null> {
		return this.wallets.findOne({ where: { userId } })
	}

	findByUserId(manager: EntityManager, userId: string): Promise<Wallet | null> {
		return manager.getRepository(Wallet).findOne({ where: { userId } })
	}

	findByAddressId(
		manager: EntityManager,
		addressId: string,
	): Promise<Wallet | null> {
		return manager.getRepository(Wallet).findOne({ where: { addressId } })
	}

	lockByUserId(manager: EntityManager, userId: string): Promise<Wallet | null> {
		return manager
			.getRepository(Wallet)
			.createQueryBuilder('wallet')
			.setLock('pessimistic_write')
			.where('wallet.user_id = :userId', { userId })
			.getOne()
	}

	lockById(manager: EntityManager, id: string): Promise<Wallet | null> {
		return manager
			.getRepository(Wallet)
			.createQueryBuilder('wallet')
			.setLock('pessimistic_write')
			.where('wallet.id = :id', { id })
			.getOne()
	}

	async updateBalance(
		manager: EntityManager,
		walletId: string,
		balance: string,
	): Promise<void> {
		await manager.getRepository(Wallet).update({ id: walletId }, { balance })
	}

	async createWithUniqueAddress(
		manager: EntityManager,
		userId: string,
	): Promise<Wallet> {
		const wallets = manager.getRepository(Wallet)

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
					this.logger.warn('Colisão de endereço da carteira; tentando novamente', {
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
