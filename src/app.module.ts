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
import { buildTypeOrmOptions } from './shared/database/index.js'
import { AllExceptionsFilter } from './shared/filters/all-exceptions.filter.js'
import { ObserveModule } from './observe.js'
import { RateLimitModule } from './shared/rate-limit/rate-limit.module.js'
import { UsersModule } from './users/users.module.js'
import { WalletsModule } from './wallets/wallets.module.js'
import { TransactionsModule } from './transactions/transactions.module.js'

@Module({
	imports: [
		ConfigModule.forRoot({
			isGlobal: true,
			validate: validateEnv,
		}),
		ObserveModule.forRootAsync({
			inject: [ConfigService],
			useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
				enabled: config.get('NODE_ENV', { infer: true }) === 'production',
				appKey: config.get('OBSERVE_APP_KEY', { infer: true }) ?? '',
				appSecret: config.get('OBSERVE_APP_SECRET', { infer: true }) ?? '',
				serviceId: 'gact-wallet-api',
			}),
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
		RateLimitModule,
		TypeOrmModule.forRootAsync({
			inject: [ConfigService],
			useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
				...buildTypeOrmOptions({
					host: config.get('POSTGRES_HOST', { infer: true }),
					port: config.get('POSTGRES_PORT', { infer: true }),
					username: config.get('POSTGRES_USER', { infer: true }),
					password: config.get('POSTGRES_PASSWORD', { infer: true }),
					database: config.get('POSTGRES_DB', { infer: true }),
				}),
				autoLoadEntities: true,
			}),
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
