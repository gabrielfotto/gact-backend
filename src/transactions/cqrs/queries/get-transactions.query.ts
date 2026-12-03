import { Logger, NotFoundException } from '@nestjs/common'
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs'
import { InjectRepository } from '@nestjs/typeorm'
import { LessThan, type Repository } from 'typeorm'
import { Wallet } from '../../../wallets/wallets.entity.js'
import {
	GetTransactionsQueryDto,
	PaginatedTransactionsResponseDto,
	TransactionResponseDto,
} from '../../dtos/index.js'
import { Transaction } from '../../transactions.entity.js'

export class GetTransactionsQuery {
	constructor(
		public readonly userId: string,
		public readonly params: GetTransactionsQueryDto,
	) {}
}

@QueryHandler(GetTransactionsQuery)
export class GetTransactionsHandler
	implements
		IQueryHandler<GetTransactionsQuery, PaginatedTransactionsResponseDto>
{
	private readonly logger = new Logger(GetTransactionsHandler.name)

	constructor(
		@InjectRepository(Wallet)
		private readonly wallets: Repository<Wallet>,
		@InjectRepository(Transaction)
		private readonly transactions: Repository<Transaction>,
	) {}

	async execute(
		query: GetTransactionsQuery,
	): Promise<PaginatedTransactionsResponseDto> {
		const { userId, params } = query
		const limit = params.limit ?? 20

		this.logger.log('Listing transactions', {
			userId,
			limit,
			cursor: params.cursor,
		})

		const wallet = await this.wallets.findOne({
			where: { userId },
			select: { id: true },
		})
		if (!wallet) {
			throw new NotFoundException('Carteira não encontrada')
		}

		const rows = await this.transactions.find({
			where: {
				walletId: wallet.id,
				...(params.cursor ? { id: LessThan(params.cursor) } : {}),
			},
			order: { id: 'DESC' },
			take: limit + 1,
		})

		const hasNextPage = rows.length > limit
		const items = hasNextPage ? rows.slice(0, limit) : rows
		const nextCursor = hasNextPage ? (items.at(-1)?.id ?? null) : null

		this.logger.log('Transactions listed', {
			userId,
			walletId: wallet.id,
			count: items.length,
			hasNextPage,
		})

		return {
			items: items.map(toResponse),
			nextCursor,
		}
	}
}

function toResponse(transaction: Transaction): TransactionResponseDto {
	return {
		id: transaction.id,
		status: transaction.status,
		operation: transaction.operation,
		value: transaction.value,
		walletBalanceBefore: transaction.walletBalanceBefore,
		walletBalanceAfter: transaction.walletBalanceAfter,
		walletId: transaction.walletId,
		sourceWalletId: transaction.sourceWalletId ?? null,
		originalTransactionId: transaction.originalTransactionId ?? null,
		relatedTransactionId: transaction.relatedTransactionId ?? null,
		createdAt: transaction.createdAt,
	}
}
