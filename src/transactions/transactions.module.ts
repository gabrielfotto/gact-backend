import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Wallet } from '../wallets/wallets.entity.js'
import { CreateTransactionHandler } from './cqrs/commands/index.js'
import { GetTransactionsHandler } from './cqrs/queries/index.js'
import { Transaction } from './transactions.entity.js'
import { TransactionsController } from './transactions.controller.js'

@Module({
	imports: [TypeOrmModule.forFeature([Transaction, Wallet])],
	controllers: [TransactionsController],
	providers: [CreateTransactionHandler, GetTransactionsHandler],
	exports: [TypeOrmModule],
})
export class TransactionsModule {}
