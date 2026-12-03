import { Module } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'
import { CacheModule } from '@nestjs/cache-manager'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { AuthenticationModule } from '@nestjs/authentication'
import { CqrsModule } from '@nestjs/cqrs'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppController } from './app.controller.js'
import { AppService } from './app.service.js'
import { EnvironmentVariables, validateEnv } from './env.validation.js'
import { AllExceptionsFilter } from './shared/filters/all-exceptions.filter.js'
import { UsersModule } from './users/users.module.js'
import { WalletsModule } from './wallets/wallets.module.js'
import { TransactionsModule } from './transactions/transactions.module.js';

@Module({
	imports: [
		ConfigModule.forRoot({
			isGlobal: true,
			validate: validateEnv,
		}),
		CacheModule.register({
			isGlobal: true,
		}),
		AuthenticationModule.forRootAsync({
			inject: [ConfigService],
			useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
				accessToken: {
					key: config.get('ACCESS_TOKEN_KEY', { infer: true }),
					ttl: config.get('ACCESS_TOKEN_TTL', { infer: true }),
				},
				refreshToken: {
					ttl: config.get('REFRESH_TOKEN_TTL', { infer: true }),
					absoluteTtl: config.get('REFRESH_TOKEN_ABSOLUTE_TTL', {
						infer: true,
					}),
				},
			}),
		}),
		TypeOrmModule.forRootAsync({
			inject: [ConfigService],
			useFactory: (config: ConfigService<EnvironmentVariables, true>) => {
				const nodeEnv = config.get('NODE_ENV', { infer: true })
				const synchronize =
					config.get('TYPEORM_SYNCHRONIZE', { infer: true }) ??
					nodeEnv !== 'production'

				return {
					type: 'postgres' as const,
					host: config.get('POSTGRES_HOST', { infer: true }),
					port: config.get('POSTGRES_PORT', { infer: true }),
					username: config.get('POSTGRES_USER', { infer: true }),
					password: config.get('POSTGRES_PASSWORD', { infer: true }),
					database: config.get('POSTGRES_DB', { infer: true }),
					autoLoadEntities: true,
					synchronize,
				}
			},
		}),
		CqrsModule.forRoot(),
		UsersModule,
		WalletsModule,
		TransactionsModule,
	],
	controllers: [AppController],
	providers: [
		AppService,
		{ provide: APP_FILTER, useClass: AllExceptionsFilter },
	],
})
export class AppModule {}
