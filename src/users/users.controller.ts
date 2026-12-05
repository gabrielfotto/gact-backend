import {
	Body,
	Controller,
	Get,
	HttpCode,
	Param,
	ParseUUIDPipe,
	Post,
	Req,
	Res,
	UnauthorizedException,
} from '@nestjs/common'
import { CommandBus, QueryBus } from '@nestjs/cqrs'
import { CurrentUser, Public, type TokenPair } from '@nestjs/authentication'
import { Throttle } from '@nestjs/throttler'
import type { Request, Response } from 'express'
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
	RequestPasswordRecoveryDto,
	ResendEmailTwoFactorDto,
	ResetPasswordDto,
	SignInDto,
	UserResponseDto,
	VerifyEmailTwoFactorDto,
} from './dtos/index.js'
import { AuthCookies } from './auth-cookies.js'
import { User } from './users.entity.js'

type SessionResponse = {
	expiresIn: number
}

@Controller('users')
export class UsersController {
	constructor(
		private readonly commandBus: CommandBus,
		private readonly queryBus: QueryBus,
		private readonly authCookies: AuthCookies,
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
	async signIn(
		@Body() body: SignInDto,
		@Res({ passthrough: true }) res: Response,
	): Promise<SignInResult | SessionResponse> {
		const result: SignInResult = await this.commandBus.execute(
			new SignInCommand(body),
		)
		if ('accessToken' in result) {
			return this.issueSession(res, result)
		}
		return result
	}

	@Public()
	@Throttle({ default: { limit: 10, ttl: 60_000 } })
	@Post('sign-in/email-pin')
	@HttpCode(200)
	async verifyEmailPin(
		@Body() body: VerifyEmailTwoFactorDto,
		@Res({ passthrough: true }) res: Response,
	): Promise<SessionResponse> {
		const tokens: TokenPair = await this.commandBus.execute(
			new VerifyEmailTwoFactorCommand(body),
		)
		return this.issueSession(res, tokens)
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
	async refresh(
		@Req() req: Request,
		@Res({ passthrough: true }) res: Response,
	): Promise<SessionResponse> {
		const refreshToken = this.authCookies.readRefresh(req)
		if (!refreshToken) {
			this.authCookies.clear(res)
			throw new UnauthorizedException('Refresh token inválido ou expirado')
		}
		try {
			const tokens: TokenPair = await this.commandBus.execute(
				new RefreshTokenCommand(refreshToken),
			)
			return this.issueSession(res, tokens)
		} catch (error) {
			this.authCookies.clear(res)
			throw error
		}
	}

	@Public()
	@Post('token/revoke')
	@HttpCode(204)
	async revoke(
		@Req() req: Request,
		@Res({ passthrough: true }) res: Response,
	): Promise<void> {
		const refreshToken = this.authCookies.readRefresh(req)
		await this.commandBus.execute(new RevokeTokenCommand(refreshToken))
		this.authCookies.clear(res)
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

	private issueSession(res: Response, tokens: TokenPair): SessionResponse {
		this.authCookies.setTokens(res, tokens)
		return { expiresIn: tokens.expiresIn }
	}
}
