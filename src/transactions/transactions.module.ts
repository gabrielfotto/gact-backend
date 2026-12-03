import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { WalletsModule } from '../wallets/wallets.module.js'
import { CreateTransactionHandler } from './cqrs/commands/index.js'
import { GetTransactionsHandler } from './cqrs/queries/index.js'
import { Transaction } from './transactions.entity.js'
import { TransactionsController } from './transactions.controller.js'
import { TransactionRepository } from './transactions.repository.js'

@Module({
	imports: [TypeOrmModule.forFeature([Transaction]), WalletsModule],
	controllers: [TransactionsController],
	providers: [
		CreateTransactionHandler,
		GetTransactionsHandler,
		TransactionRepository,
	],
	exports: [TypeOrmModule, TransactionRepository],
})
export class TransactionsModule {}
