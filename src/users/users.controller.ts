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
	ConfirmDisableEmailTwoFactorCommand,
	ConfirmEnableEmailTwoFactorCommand,
	CreateUserCommand,
	DisableEmailTwoFactorCommand,
	EnableEmailTwoFactorCommand,
	type EmailTwoFactorMessage,
	RefreshTokenCommand,
	RequestPasswordRecoveryCommand,
	type RequestPasswordRecoveryResult,
	ResendEmailTwoFactorCommand,
	type ResendEmailTwoFactorResult,
	ResetPasswordCommand,
	RevokeTokenCommand,
	SignInCommand,
	type SignInResult,
	VerifyEmailTwoFactorCommand,
} from './cqrs/commands/index.js'
import { GetUserQuery } from './cqrs/queries/index.js'
import {
	ConfirmEmailTwoFactorDto,
	ConfirmPasswordDto,
	CreateUserDto,
	RefreshTokenDto,
	RequestPasswordRecoveryDto,
	ResendEmailTwoFactorDto,
	ResetPasswordDto,
	RevokeTokenDto,
	SignInDto,
	UserResponseDto,
	VerifyEmailTwoFactorDto,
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
	signIn(@Body() body: SignInDto): Promise<SignInResult> {
		return this.commandBus.execute(new SignInCommand(body))
	}

	@Public()
	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post('sign-in/email-pin')
	@HttpCode(200)
	verifyEmailPin(@Body() body: VerifyEmailTwoFactorDto): Promise<TokenPair> {
		return this.commandBus.execute(new VerifyEmailTwoFactorCommand(body))
	}

	@Public()
	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post('sign-in/email-pin/resend')
	@HttpCode(200)
	resendEmailPin(
		@Body() body: ResendEmailTwoFactorDto,
	): Promise<ResendEmailTwoFactorResult> {
		return this.commandBus.execute(new ResendEmailTwoFactorCommand(body))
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

	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post('me/email-two-factor/enable')
	@HttpCode(200)
	enableEmailTwoFactor(
		@CurrentUser() user: User,
		@Body() body: ConfirmPasswordDto,
	): Promise<EmailTwoFactorMessage> {
		return this.commandBus.execute(
			new EnableEmailTwoFactorCommand(user.id, body),
		)
	}

	@Post('me/email-two-factor/confirm')
	@HttpCode(204)
	confirmEmailTwoFactor(
		@CurrentUser() user: User,
		@Body() body: ConfirmEmailTwoFactorDto,
	): Promise<void> {
		return this.commandBus.execute(
			new ConfirmEnableEmailTwoFactorCommand(user.id, body),
		)
	}

	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post('me/email-two-factor/disable')
	@HttpCode(200)
	disableEmailTwoFactor(
		@CurrentUser() user: User,
		@Body() body: ConfirmPasswordDto,
	): Promise<EmailTwoFactorMessage> {
		return this.commandBus.execute(
			new DisableEmailTwoFactorCommand(user.id, body),
		)
	}

	@Post('me/email-two-factor/disable/confirm')
	@HttpCode(204)
	confirmDisableEmailTwoFactor(
		@CurrentUser() user: User,
		@Body() body: ConfirmEmailTwoFactorDto,
	): Promise<void> {
		return this.commandBus.execute(
			new ConfirmDisableEmailTwoFactorCommand(user.id, body),
		)
	}

	@Get('me')
	me(@CurrentUser() user: User): UserResponseDto {
		return {
			id: user.id,
			name: user.name,
			email: user.email,
			emailTwoFactorEnabled: user.emailTwoFactorEnabled,
			createdAt: user.createdAt,
		}
	}

	@Get(':id')
	findOne(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
		return this.queryBus.execute(new GetUserQuery(id))
	}
}
