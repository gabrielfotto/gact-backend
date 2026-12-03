import { Body, Controller, Get, Post, Query } from '@nestjs/common'
import { CommandBus, QueryBus } from '@nestjs/cqrs'
import { CurrentUser } from '@nestjs/authentication'
import { User } from '../users/users.entity.js'
import { CreateTransactionCommand } from './cqrs/commands/index.js'
import { GetTransactionsQuery } from './cqrs/queries/index.js'
import {
	CreateTransactionDto,
	GetTransactionsQueryDto,
	PaginatedTransactionsResponseDto,
	TransactionResponseDto,
} from './dtos/index.js'

@Controller('transactions')
export class TransactionsController {
	constructor(
		private readonly commandBus: CommandBus,
		private readonly queryBus: QueryBus,
	) {}

	@Get()
	list(
		@CurrentUser() user: User,
		@Query() query: GetTransactionsQueryDto,
	): Promise<PaginatedTransactionsResponseDto> {
		return this.queryBus.execute(new GetTransactionsQuery(user.id, query))
	}

	@Post()
	create(
		@CurrentUser() user: User,
		@Body() body: CreateTransactionDto,
	): Promise<TransactionResponseDto> {
		return this.commandBus.execute(new CreateTransactionCommand(user.id, body))
	}
}
