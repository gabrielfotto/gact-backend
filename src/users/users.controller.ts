import {
	Body,
	Controller,
	Get,
	HttpCode,
	Param,
	ParseUUIDPipe,
	Post,
} from '@nestjs/common'
import { CommandBus, QueryBus } from '@nestjs/cqrs'
import { CurrentUser, Public, type TokenPair } from '@nestjs/authentication'
import { Throttle } from '@nestjs/throttler'
import {
	CreateUserCommand,
	RefreshTokenCommand,
	RequestPasswordRecoveryCommand,
	type RequestPasswordRecoveryResult,
	ResetPasswordCommand,
	RevokeTokenCommand,
	SignInCommand,
} from './cqrs/commands/index.js'
import { GetUserQuery } from './cqrs/queries/index.js'
import {
	CreateUserDto,
	RefreshTokenDto,
	RequestPasswordRecoveryDto,
	ResetPasswordDto,
	RevokeTokenDto,
	SignInDto,
	UserResponseDto,
} from './dtos/index.js'
import { User } from './users.entity.js'

@Controller('users')
export class UsersController {
	constructor(
		private readonly commandBus: CommandBus,
		private readonly queryBus: QueryBus,
	) {}

	@Public()
	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post()
	create(@Body() body: CreateUserDto): Promise<UserResponseDto> {
		return this.commandBus.execute(new CreateUserCommand(body))
	}

	@Public()
	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post('sign-in')
	@HttpCode(200)
	signIn(@Body() body: SignInDto): Promise<TokenPair> {
		return this.commandBus.execute(new SignInCommand(body))
	}

	@Public()
	@Post('token/refresh')
	@HttpCode(200)
	refresh(@Body() body: RefreshTokenDto): Promise<TokenPair> {
		return this.commandBus.execute(new RefreshTokenCommand(body))
	}

	@Public()
	@Post('token/revoke')
	@HttpCode(204)
	revoke(@Body() body: RevokeTokenDto): Promise<void> {
		return this.commandBus.execute(new RevokeTokenCommand(body))
	}

	@Public()
	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post('password-recovery')
	@HttpCode(200)
	requestRecovery(
		@Body() body: RequestPasswordRecoveryDto,
	): Promise<RequestPasswordRecoveryResult> {
		return this.commandBus.execute(new RequestPasswordRecoveryCommand(body))
	}

	@Public()
	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post('password-reset')
	@HttpCode(204)
	resetPassword(@Body() body: ResetPasswordDto): Promise<void> {
		return this.commandBus.execute(new ResetPasswordCommand(body))
	}

	@Get('me')
	me(@CurrentUser() user: User): UserResponseDto {
		return {
			id: user.id,
			name: user.name,
			email: user.email,
			createdAt: user.createdAt,
		}
	}

	@Get(':id')
	findOne(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
		return this.queryBus.execute(new GetUserQuery(id))
	}
}
