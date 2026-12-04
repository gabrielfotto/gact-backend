import { Module } from '@nestjs/common'
import { PasswordHasher } from '@nestjs/authentication'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Argon2PasswordHasher } from './argon2-password-hasher.js'
import { EmailProviderModule } from '../shared/providers/email/email-provider.module.js'
import { WalletsModule } from '../wallets/wallets.module.js'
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
		JwtAuth,
		UserRepository,
		CreateUserHandler,
		GetUserHandler,
		RequestPasswordRecoveryHandler,
		ResetPasswordHandler,
		SignInHandler,
		RefreshTokenHandler,
		RevokeTokenHandler,
	],
	exports: [TypeOrmModule, UserRepository],
})
export class UsersModule {}
