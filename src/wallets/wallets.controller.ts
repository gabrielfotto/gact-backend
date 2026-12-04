import { Controller, Get } from '@nestjs/common'
import { QueryBus } from '@nestjs/cqrs'
import { CurrentUser } from '@nestjs/authentication'
import { User } from '../users/users.entity.js'
import { GetMyWalletQuery } from './cqrs/queries/index.js'
import { WalletResponseDto } from './dtos/index.js'

@Controller('wallets')
export class WalletsController {
	constructor(private readonly queryBus: QueryBus) {}

	@Get('me')
	me(@CurrentUser() user: User): Promise<WalletResponseDto> {
		return this.queryBus.execute(new GetMyWalletQuery(user.id))
	}
}
