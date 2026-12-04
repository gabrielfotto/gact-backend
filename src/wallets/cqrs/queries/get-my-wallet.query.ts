import { Logger, NotFoundException } from '@nestjs/common'
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs'
import { WalletResponseDto } from '../../dtos/index.js'
import { WalletRepository } from '../../wallets.repository.js'

export class GetMyWalletQuery {
	constructor(public readonly userId: string) {}
}

@QueryHandler(GetMyWalletQuery)
export class GetMyWalletHandler implements IQueryHandler<
	GetMyWalletQuery,
	WalletResponseDto
> {
	private readonly logger = new Logger(GetMyWalletHandler.name)

	constructor(private readonly wallets: WalletRepository) {}

	async execute(query: GetMyWalletQuery): Promise<WalletResponseDto> {
		const { userId } = query
		this.logger.log('Fetching wallet for user', { userId })

		const wallet = await this.wallets.findOneByUserId(userId)
		if (!wallet) {
			this.logger.warn('Wallet not found', { userId })
			throw new NotFoundException('Carteira não encontrada')
		}

		this.logger.log('Wallet fetched', {
			userId,
			walletId: wallet.id,
			addressId: wallet.addressId,
		})

		return {
			id: wallet.id,
			balance: wallet.balance,
			addressId: wallet.addressId,
			userId: wallet.userId,
			createdAt: wallet.createdAt,
		}
	}
}
