import { Module } from '@nestjs/common'
import { PasswordHasher } from '@nestjs/authentication'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Argon2PasswordHasher } from './argon2-password-hasher.js'
import { EmailProviderModule } from '../shared/providers/email/email-provider.module.js'
import { WalletsModule } from '../wallets/wallets.module.js'
import {
	ConfirmDisableEmailTwoFactorHandler,
	ConfirmEnableEmailTwoFactorHandler,
	CreateUserHandler,
	DisableEmailTwoFactorHandler,
	EnableEmailTwoFactorHandler,
	RefreshTokenHandler,
	RequestPasswordRecoveryHandler,
	ResendEmailTwoFactorHandler,
	ResetPasswordHandler,
	RevokeTokenHandler,
	SignInHandler,
	VerifyEmailTwoFactorHandler,
} from './cqrs/commands/index.js'
import { GetUserHandler } from './cqrs/queries/index.js'
import { AuthCookies } from './auth-cookies.js'
import { JwtAuth } from './jwt-auth.provider.js'
import { UsersController } from './users.controller.js'
import { User } from './users.entity.js'
import { UserRepository } from './users.repository.js'

@Module({
	imports: [
		TypeOrmModule.forFeature([User]),
		WalletsModule,
		EmailProviderModule,
	],
	controllers: [UsersController],
	providers: [
		{
			provide: PasswordHasher,
			useFactory: () => new Argon2PasswordHasher(),
		},
		AuthCookies,
		JwtAuth,
		UserRepository,
		CreateUserHandler,
		GetUserHandler,
		RequestPasswordRecoveryHandler,
		ResetPasswordHandler,
		SignInHandler,
		VerifyEmailTwoFactorHandler,
		ResendEmailTwoFactorHandler,
		EnableEmailTwoFactorHandler,
		ConfirmEnableEmailTwoFactorHandler,
		DisableEmailTwoFactorHandler,
		ConfirmDisableEmailTwoFactorHandler,
		RefreshTokenHandler,
		RevokeTokenHandler,
	],
	exports: [TypeOrmModule, UserRepository],
})
export class UsersModule {}
