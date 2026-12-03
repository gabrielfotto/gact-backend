import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { LessThan, type EntityManager, type Repository } from 'typeorm'
import {
	Transaction,
	TransactionOperation,
} from './transactions.entity.js'

@Injectable()
export class TransactionRepository {
	constructor(
		@InjectRepository(Transaction)
		private readonly transactions: Repository<Transaction>,
	) {}

	findById(
		manager: EntityManager,
		id: string,
	): Promise<Transaction | null> {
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
		options: { cursor?: string; limit: number },
	): Promise<Transaction[]> {
		return this.transactions.find({
			where: {
				walletId,
				...(options.cursor ? { id: LessThan(options.cursor) } : {}),
			},
			order: { id: 'DESC' },
			take: options.limit + 1,
		})
	}
}
