import { Logger, NotFoundException } from '@nestjs/common'
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs'
import { WalletRepository } from '../../../wallets/wallets.repository.js'
import {
	GetTransactionsQueryDto,
	PaginatedTransactionsResponseDto,
	TransactionResponseDto,
} from '../../dtos/index.js'
import { Transaction } from '../../transactions.entity.js'
import { TransactionRepository } from '../../transactions.repository.js'

export class GetTransactionsQuery {
	constructor(
		public readonly userId: string,
		public readonly params: GetTransactionsQueryDto,
	) {}
}

@QueryHandler(GetTransactionsQuery)
export class GetTransactionsHandler implements IQueryHandler<
	GetTransactionsQuery,
	PaginatedTransactionsResponseDto
> {
	private readonly logger = new Logger(GetTransactionsHandler.name)

	constructor(
		private readonly wallets: WalletRepository,
		private readonly transactions: TransactionRepository,
	) {}

	async execute(
		query: GetTransactionsQuery,
	): Promise<PaginatedTransactionsResponseDto> {
		const { userId, params } = query
		const limit = params.limit ?? 20
		const from = params.from ? startOfUtcDay(params.from) : undefined
		const to = params.to ? endOfUtcDay(params.to) : undefined

		this.logger.log('Listing transactions', {
			userId,
			limit,
			cursor: params.cursor,
			from: params.from,
			to: params.to,
		})

		const wallet = await this.wallets.findIdByUserId(userId)
		if (!wallet) {
			throw new NotFoundException('Carteira não encontrada')
		}

		const rows = await this.transactions.listByWalletId(wallet.id, {
			cursor: params.cursor,
			limit,
			from,
			to,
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

function startOfUtcDay(date: string): Date {
	return new Date(`${date}T00:00:00.000Z`)
}

function endOfUtcDay(date: string): Date {
	return new Date(`${date}T23:59:59.999Z`)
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
