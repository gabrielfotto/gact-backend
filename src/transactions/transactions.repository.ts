import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import {
	Between,
	LessThan,
	LessThanOrEqual,
	MoreThanOrEqual,
	type EntityManager,
	type FindOptionsWhere,
	type Repository,
} from 'typeorm'
import { Transaction, TransactionOperation } from './transactions.entity.js'

export type ListTransactionsOptions = {
	cursor?: string
	limit: number
	from?: Date
	to?: Date
}

@Injectable()
export class TransactionRepository {
	constructor(
		@InjectRepository(Transaction)
		private readonly transactions: Repository<Transaction>,
	) {}

	findById(manager: EntityManager, id: string): Promise<Transaction | null> {
		return manager.getRepository(Transaction).findOne({ where: { id } })
	}

	findTransferReceived(
		manager: EntityManager,
		relatedTransactionId: string,
	): Promise<Transaction | null> {
		return manager.getRepository(Transaction).findOne({
			where: {
				relatedTransactionId,
				operation: TransactionOperation.TransferReceived,
			},
		})
	}

	findTransferSent(
		manager: EntityManager,
		relatedTransactionId: string,
	): Promise<Transaction | null> {
		return manager.getRepository(Transaction).findOne({
			where: {
				relatedTransactionId,
				operation: TransactionOperation.TransferSent,
			},
		})
	}

	existsReversal(
		manager: EntityManager,
		originalTransactionId: string,
	): Promise<boolean> {
		return manager.getRepository(Transaction).exists({
			where: { originalTransactionId },
		})
	}

	insert(
		manager: EntityManager,
		data: Partial<Transaction>,
	): Promise<Transaction> {
		const transactions = manager.getRepository(Transaction)
		return transactions.save(transactions.create(data))
	}

	async nextUuid(manager: EntityManager): Promise<string> {
		const rows = (await manager.query('SELECT uuidv7() AS id')) as Array<{
			id: string
		}>
		return rows[0]!.id
	}

	listByWalletId(
		walletId: string,
		options: ListTransactionsOptions,
	): Promise<Transaction[]> {
		const where: FindOptionsWhere<Transaction> = {
			walletId,
			...(options.cursor ? { id: LessThan(options.cursor) } : {}),
		}

		if (options.from && options.to) {
			where.createdAt = Between(options.from, options.to)
		} else if (options.from) {
			where.createdAt = MoreThanOrEqual(options.from)
		} else if (options.to) {
			where.createdAt = LessThanOrEqual(options.to)
		}

		return this.transactions.find({
			where,
			order: { id: 'DESC' },
			take: options.limit + 1,
		})
	}
}
