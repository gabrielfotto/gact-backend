import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { EmailProviderModule } from '../shared/providers/email/email-provider.module.js'
import { Wallet } from '../wallets/wallets.entity.js'
import {
	CreateUserHandler,
	RefreshTokenHandler,
	RequestPasswordRecoveryHandler,
	ResetPasswordHandler,
	RevokeTokenHandler,
	SignInHandler,
} from './cqrs/commands/index.js'
import { GetUserHandler } from './cqrs/queries/index.js'
import { JwtAuth } from './jwt-auth.provider.js'
import { UsersController } from './users.controller.js'
import { User } from './users.entity.js'

@Module({
	imports: [TypeOrmModule.forFeature([User, Wallet]), EmailProviderModule],
	controllers: [UsersController],
	providers: [
		JwtAuth,
		CreateUserHandler,
		GetUserHandler,
		RequestPasswordRecoveryHandler,
		ResetPasswordHandler,
		SignInHandler,
		RefreshTokenHandler,
		RevokeTokenHandler,
	],
	exports: [TypeOrmModule],
})
export class UsersModule {}
