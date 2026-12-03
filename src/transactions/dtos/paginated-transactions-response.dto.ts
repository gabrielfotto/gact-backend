import { TransactionResponseDto } from './transaction-response.dto.js'

export class PaginatedTransactionsResponseDto {
	items!: TransactionResponseDto[]
	nextCursor!: string | null
}
